import {
  JOINT_KEYS,
  JOINT_LABELS,
  JOINT_PAIN_LIMIT,
} from "../../../../../domain/joints"
import { MEASUREMENT_LIMITS } from "../../../../../domain/measurement"
import {
  FIELD_ALIASES,
  jointCsvField,
  jointOfCsvField,
  type CsvField,
  type JointCsvField,
} from "../csv/csv-columns"

type FieldDescription = {
  description: string
  type: string
  unit: string
}

const JOINT_DESCRIPTIONS = Object.fromEntries(
  JOINT_KEYS.map((joint) => [
    jointCsvField(joint),
    {
      description: `Dor em ${JOINT_LABELS[joint].toLowerCase()} nas últimas 24h, de 1 (leve) a 5 (forte). Sem dor fica vazio, nunca 0; veja Dor por articulação.`,
      type: "integer",
      unit: "-",
    },
  ]),
) as Record<JointCsvField, FieldDescription>

/** Typed on every `CsvField` so a new field can't ship without a description on the page. */
const FIELD_DESCRIPTIONS: Record<CsvField, FieldDescription> = {
  ...JOINT_DESCRIPTIONS,
  date: {
    description: "Dia da medida. Obrigatório. Uma medida por data.",
    type: "date",
    unit: "-",
  },
  weightKg: {
    description: "Peso corporal. Obrigatório.",
    type: "decimal",
    unit: "kg",
  },
  bodyFatPercentage: {
    description: "Percentual de gordura corporal.",
    type: "decimal",
    unit: "%",
  },
  musclePercentage: {
    description: "Percentual de massa muscular.",
    type: "decimal",
    unit: "%",
  },
  restingMetabolismKcal: {
    description:
      "Metabolismo basal. Valores com fração são arredondados; `1.696` é lido como 1696.",
    type: "decimal",
    unit: "kcal",
  },
  waistCm: {
    description: "Circunferência da cintura.",
    type: "decimal",
    unit: "cm",
  },
  sleepHours: {
    description: "Horas dormidas na noite anterior, em decimal (7.5 = 7h30).",
    type: "decimal",
    unit: "h",
  },
  disposition: {
    description: "Disposição do dia, de 1 (pior) a 5 (melhor).",
    type: "integer",
    unit: "-",
  },
  energy: {
    description:
      "Energia e foco do dia anterior, de 1 (sem energia) a 5 (com energia).",
    type: "integer",
    unit: "-",
  },
  alcohol: {
    description:
      "Álcool do dia anterior: 0 nenhum, 1 pouco (1 a 2 doses), 2 moderado (3 a 4), 3 muito (5 ou mais). 1 dose = lata de cerveja, taça de vinho ou dose de destilado.",
    type: "integer",
    unit: "-",
  },
  offProtocol: {
    description:
      "Pesagem fora do padrão (outro horário, após comer, beber ou treinar, ou outra balança). Marcada com `1`, `true`, `sim` ou `x`; veja Campos de marcação.",
    type: "flag",
    unit: "-",
  },
  sick: {
    description:
      "Doente ou com sintomas. Marcada com `1`, `true`, `sim` ou `x`; veja Campos de marcação.",
    type: "flag",
    unit: "-",
  },
  notes: {
    description: "Texto livre.",
    type: "text",
    unit: "-",
  },
  createdAt: {
    description:
      "Quando a medida foi criada. Mantém o valor original da medida. Só existe em exportações do BodyLog.",
    type: "timestamp ISO 8601",
    unit: "-",
  },
  updatedAt: {
    description:
      "Quando a medida foi alterada pela última vez. Mantém o valor original; sem a coluna, vale o horário da importação. Só existe em exportações do BodyLog.",
    type: "timestamp ISO 8601",
    unit: "-",
  },
}

const EXAMPLE_CSV = `date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,joint_pain_knee_right,notes
2026-06-01,82.4,21.5,38.2,1696,92,7.5,4,2,Treino de perna
2026-06-02,82.1,,,,,6,3,,
2026-06-03,81.9,21.3,,,,,,,`

function limitsOf(field: CsvField): string {
  if (jointOfCsvField(field)) {
    return `${JOINT_PAIN_LIMIT.min} a ${JOINT_PAIN_LIMIT.max} (inteiro)`
  }

  if (!(field in MEASUREMENT_LIMITS)) {
    return "-"
  }

  const limit = MEASUREMENT_LIMITS[field as keyof typeof MEASUREMENT_LIMITS]
  const range = `${limit.min} a ${limit.max}`

  return "integer" in limit ? `${range} (inteiro)` : range
}

function fieldRow(field: CsvField): string {
  const { description, type, unit } = FIELD_DESCRIPTIONS[field]
  const [canonical = "", ...others] = FIELD_ALIASES[field]
  const aliases = others.map((alias) => `\`${alias}\``).join(", ") || "-"

  return `| \`${canonical}\` | ${aliases} | ${type} | ${unit} | ${limitsOf(field)} | ${description} |`
}

/** Markdown page that tells an agent how to turn a spreadsheet into a CSV the importer accepts. */
export function renderImportFormat(): string {
  const rows = (Object.keys(FIELD_ALIASES) as CsvField[]).map(fieldRow)

  return `# Formato de importação de CSV do BodyLog

Estas instruções são para um agente que vai converter a planilha de uma pessoa em um arquivo CSV que o BodyLog importa. Extraia só os dados deste formato, nunca invente nem estime valores e não faça perguntas durante a conversão: o que não se encaixar fica de fora e vai na lista de ignorados.

## Campos

Só \`date\` e \`weight_kg\` são obrigatórios. Use sempre o cabeçalho canônico (primeira coluna da tabela). A coluna "Outros cabeçalhos" lista os nomes que o importador também aceita; a comparação ignora maiúsculas, acentos e a diferença entre \`_\`, \`-\` e espaço. Valores fora dos limites tornam a linha inválida.

| Cabeçalho canônico | Outros cabeçalhos | Tipo | Unidade | Limites | Descrição |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}

## Campos de marcação

\`off_protocol\` e \`sick\` são marcações, não números: \`1\`, \`true\`, \`sim\` ou \`x\` (em qualquer caixa) marcam o campo, e qualquer outro valor torna a linha inválida. Célula vazia mantém o valor já salvo, então o CSV só consegue marcar, nunca desmarcar. Ao gerar o arquivo, use \`1\` para marcar e deixe vazio quando a planilha não indicar a marcação.

## Dor por articulação

As colunas \`joint_pain_*\` registram a dor de cada articulação nas últimas 24h, de \`1\` a \`5\`. Sem dor ou desconhecida fica vazia: o BodyLog não grava \`0\`, e uma célula vazia mantém o valor já salvo, então o CSV só consegue registrar dor, nunca apagá-la. Inclua só as colunas das articulações que a planilha traz.

## Formato de saída

Gere o arquivo neste formato único:

- Cabeçalhos canônicos em inglês (\`date\`, \`weight_kg\`, ...).
- Delimitador \`,\`.
- Datas em \`YYYY-MM-DD\`.
- Números com ponto decimal e sem separador de milhar, sem unidades.
- Codificação UTF-8.

O importador também aceita datas \`D/M/YYYY\`, vírgula decimal, delimitador \`;\` e Windows-1252, mas não os use ao gerar o arquivo.

## Regras de conversão

1. Descubra qual coluna da planilha corresponde a cada campo. Coluna sem campo correspondente (por exemplo IMC, ou gordura em kg) é descartada, sem conversão. Dados fora do formato não entram no arquivo.
2. Datas: se alguma data da coluna tiver uma parte maior que 12, deduza a ordem dia/mês a partir dela. Se nenhuma tiver, a ordem não pode ser definida e todas as linhas dessa coluna ficam de fora. Se faltar o ano, use o ano atual.
3. Se uma data aparecer em mais de uma linha, todas as linhas dessa data ficam de fora. O arquivo não pode ter a mesma data duas vezes.
4. Remova unidades e símbolos (\`82,4 kg\` vira \`82.4\`, \`21%\` vira \`21\`). Valor solto, mal definido ou que não cabe no campo (uma faixa como \`6-7\`, texto onde vai um número, um valor fora dos limites) faz a linha inteira ficar de fora.
5. Valor desconhecido fica vazio. Nunca estime nem preencha com um padrão.
6. Se a planilha não tem uma coluna, não inclua a coluna no arquivo. Uma célula vazia também mantém o valor já salvo daquela data (a importação nunca apaga um valor); você não sabe quais datas já têm registro, então uma linha com peso desconhecido entra no arquivo com \`weight_kg\` vazio; em uma data nova a prévia a marca como inválida e a pessoa pode pulá-la ali.
7. Linhas sem nenhum valor além da data são ignoradas; linhas totalmente vazias também.

## created_at e updated_at

Essas colunas existem só em exportações do BodyLog. Se a planilha for uma exportação do BodyLog, mantenha-as como estão. Em qualquer outro caso, não as inclua, nunca as crie nem invente. Sem \`updated_at\`, o BodyLog usa o horário da importação.

## Exemplo válido

\`\`\`csv
${EXAMPLE_CSV}
\`\`\`

## Último passo

Entregue à pessoa o arquivo CSV e a lista do que ficou de fora: colunas descartadas e padrões de linhas ignoradas, cada um com linhas de exemplo. Se ela quiser ajustes, faça-os em uma segunda rodada. A pessoa importa o arquivo em Ajustes, no BodyLog, e confere a prévia antes de confirmar.
`
}
