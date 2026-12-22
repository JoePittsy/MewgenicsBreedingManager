import type { Sheet } from '../../core/export/sheet';
import { download } from '../../state/download';
import { useSaveStore } from '../../state/saveStore';
import { Button } from '../shared/Button';
import { Menu } from '../shared/Menu';
import styles from './ExportMenu.module.css';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV = 'text/csv;charset=utf-8';

interface ExportProps {
  /** What the list is called, for the file name. */
  name: string;
  /** Only made when it is needed. */
  makeSheet(): Sheet;
}

/** Saves a table as a file. The code for it is only loaded once it is used. */
export function ExportButtons({ name, makeSheet }: ExportProps) {
  const day = useSaveStore((state) => state.open?.save.day ?? 0);
  const fileName = `${name}, day ${day}`;
  const saveXlsx = async () => {
    const { writeXlsx } = await import('../../core/export/xlsx');
    download(`${fileName}.xlsx`, writeXlsx(makeSheet()), XLSX);
  };
  const saveCsv = async () => {
    const { writeCsv } = await import('../../core/export/csv');
    download(`${fileName}.csv`, writeCsv(makeSheet()), CSV);
  };
  return (
    <>
      <p className={styles.hint}>Save the cats and columns shown, in this order, as a file.</p>
      <div className={styles.buttons}>
        <Button isSmall onClick={() => void saveXlsx()}>
          Excel
        </Button>
        <Button isSmall onClick={() => void saveCsv()}>
          CSV
        </Button>
      </div>
    </>
  );
}

export function ExportMenu(props: ExportProps) {
  return (
    <Menu label="Export">
      <ExportButtons {...props} />
    </Menu>
  );
}
