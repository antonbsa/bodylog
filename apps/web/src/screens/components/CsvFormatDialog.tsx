import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Info } from "@phosphor-icons/react/dist/csr/Info"

import { Button } from "../../components/Button"

/** Info button beside "Importar CSV" that explains the accepted file format. */
export function CsvFormatDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button aria-label="Formato do CSV" className="set-info" type="button">
          <Info aria-hidden size={22} />
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="csv-format">
        <DialogHeader>
          <DialogTitle>Formato do CSV</DialogTitle>
        </DialogHeader>
        <p>
          Colunas obrigatórias: <strong>Data</strong> e <strong>Peso</strong>.
          Datas em DD/MM/AAAA ou AAAA-MM-DD.
        </p>
        <p>
          Colunas reconhecidas pelo nome do cabeçalho: Data, Peso, Gordura,
          Músculo, Metabolismo basal, Cintura, Sono, Disposição e Notas. Os
          nomes do arquivo exportado pelo app também funcionam.
        </p>
        <p>
          Números com ponto ou vírgula decimal, sem unidades (72,5 e não 72,5
          kg). O ponto de milhar só vale no metabolismo basal (1.696). O
          separador pode ser vírgula ou ponto e vírgula.
        </p>
        <p>
          Colunas desconhecidas, como IMC, são ignoradas. Colunas ausentes e
          células vazias mantêm o valor já salvo.
        </p>
        <p>Antes de gravar, o app mostra uma prévia para você confirmar.</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Fechar
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
