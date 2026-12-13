/** Western digits → Arabic-Indic (١٢٣); other characters stay. */
export const toArabicDigits = (val: number | string): string => String(val).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
