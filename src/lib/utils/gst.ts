export interface GstSplitResult {
  taxType: "intra" | "inter";
  cgst: number;
  sgst: number;
  igst: number;
}

export function normalizeIndianState(state?: string | null): string {
  return (state ?? "Karnataka").trim().toLowerCase() || "karnataka";
}

export function computeGstSplit(
  taxAmount: number,
  businessState?: string | null,
  customerState?: string | null
): GstSplitResult {
  const safeTax = Number(Math.max(taxAmount || 0, 0).toFixed(2));
  const biz = normalizeIndianState(businessState);
  const cust = normalizeIndianState(customerState || businessState);
  const isIntra = biz === cust;

  if (!isIntra) {
    return {
      taxType: "inter",
      cgst: 0,
      sgst: 0,
      igst: safeTax,
    };
  }

  const cgst = Number((safeTax / 2).toFixed(2));
  const sgst = Number((safeTax - cgst).toFixed(2));
  return {
    taxType: "intra",
    cgst,
    sgst,
    igst: 0,
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(" ");
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  let rem = Math.floor(Math.abs(num));
  const parts: string[] = [];

  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);

  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);

  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);

  if (rem > 0) parts.push(threeDigitsToWords(rem));

  return parts.join(" ").trim();
}

/**
 * Converts a monetary amount into Indian Rupee words (e.g.,
 * "Rupees One Lakh Twenty Five Thousand Only").
 */
export function numberToIndianRupeesWords(amount: number): string {
  const safe = Math.max(Number(amount) || 0, 0);
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  const rupeeWords = integerToIndianWords(rupees);
  if (paise > 0) {
    return `Rupees ${rupeeWords} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `Rupees ${rupeeWords} Only`;
}
