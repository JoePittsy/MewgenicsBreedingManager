export type CellValue = string | number;

/** A table to save as a file. */
export interface Sheet {
  headings: readonly string[];
  rows: readonly (readonly CellValue[])[];
}
