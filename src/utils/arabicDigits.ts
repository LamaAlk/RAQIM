/** Western digits → Arabic-Indic (١٢٣); other characters stay. */
export const toArabicDigits = (val: number | string): string => String(val).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
/** Arabic-Indic and Persian digits → Western (123); other characters stay. */
export const toAsciiDigits = (str: string): string =>
  str.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
