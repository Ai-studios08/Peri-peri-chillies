export const widths: number[];
export const recipe: string;
export function variantPath(root: string, hash: string, width: number, format: string): string;
export function prepareVariants(root: string, input: Buffer, hash: string, maxWidth: number,
  upload?: (root: string, file: string, bytes: Buffer, mime: string) => Promise<void>): Promise<void>;
