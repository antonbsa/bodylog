import type {
  WaterContainer,
  WaterContainerInput,
  WaterContainerUpdate,
} from "../../../../../contracts/water"
import { WATER_CONTAINERS_MAX } from "../../../../../domain/water"
import type { WaterContainerRepository } from "../../db/repositories/water-containers"
import {
  createNotFoundError,
  createValidationError,
} from "../../http/request-validation"

async function requireContainer(
  repository: WaterContainerRepository,
  id: string,
) {
  const container = await repository.get(id)

  if (!container) {
    throw createNotFoundError("WATER_CONTAINER_NOT_FOUND")
  }

  return container
}

/** Container names are unique per user, ignoring case. */
function isNameTaken(list: WaterContainer[], name: string, exceptId?: string) {
  return list.some(
    (container) =>
      container.id !== exceptId &&
      container.name.toLowerCase() === name.toLowerCase(),
  )
}

/** The first container a user has is the default; later ones never take it over. */
export async function createContainer(
  repository: WaterContainerRepository,
  input: WaterContainerInput,
): Promise<WaterContainer> {
  const list = await repository.list()

  if (list.length >= WATER_CONTAINERS_MAX) {
    throw createValidationError("WATER_CONTAINER_LIMIT_REACHED")
  }

  if (isNameTaken(list, input.name)) {
    throw createValidationError("WATER_CONTAINER_NAME_TAKEN")
  }

  return repository.insert({ ...input, isDefault: list.length === 0 })
}

export async function updateContainer(
  repository: WaterContainerRepository,
  id: string,
  update: WaterContainerUpdate,
): Promise<WaterContainer> {
  await requireContainer(repository, id)

  if (update.name !== undefined) {
    if (isNameTaken(await repository.list(), update.name, id)) {
      throw createValidationError("WATER_CONTAINER_NAME_TAKEN")
    }
  }

  const updated = await repository.update(id, update)

  if (!updated) {
    throw createNotFoundError("WATER_CONTAINER_NOT_FOUND")
  }

  return updated
}

export async function makeDefaultContainer(
  repository: WaterContainerRepository,
  id: string,
): Promise<void> {
  await requireContainer(repository, id)
  await repository.setDefault(id)
}

/** The last container stays; deleting the default promotes the smallest remaining one. */
export async function deleteContainer(
  repository: WaterContainerRepository,
  id: string,
): Promise<void> {
  const list = await repository.list()
  const container = list.find((item) => item.id === id)

  if (!container) {
    throw createNotFoundError("WATER_CONTAINER_NOT_FOUND")
  }

  if (list.length === 1) {
    throw createValidationError("WATER_LAST_CONTAINER")
  }

  // `list` is ordered default first, then by capacity, so the smallest remaining is the first other one that isn't the default.
  const promoted = container.isDefault
    ? list.filter((item) => item.id !== id).sort(bySmallest)[0]
    : null

  await repository.delete(id, promoted?.id ?? null)
}

function bySmallest(a: WaterContainer, b: WaterContainer) {
  return a.capacityMl - b.capacityMl || a.name.localeCompare(b.name)
}
