import { describe, expect, it } from "vitest";
import { moneyWords, numberWords } from "./words";

describe("moneyWords", () => {
  it("reads whole rupees", () => expect(moneyWords(500)).toBe("five hundred rupees"));
  it("reads one rupee in the singular", () => expect(moneyWords(1)).toBe("one rupee"));
  it("reads paise", () => expect(moneyWords(12480.5)).toBe("twelve thousand four hundred and eighty rupees and fifty paise"));
  it("reads only paise", () => expect(moneyWords(0.25)).toBe("twenty-five paise"));
  it("reads zero", () => expect(moneyWords(0)).toBe("zero rupees"));
  it("uses lakh and crore", () => expect(moneyWords(99999999.99)).toBe("nine crore ninety-nine lakh ninety-nine thousand nine hundred and ninety-nine rupees and ninety-nine paise"));
  it("reads negatives", () => expect(moneyWords(-75)).toBe("minus seventy-five rupees"));
});
describe("numberWords", () => {
  it("reads a hundred crore", () => expect(numberWords(1000000000)).toBe("one hundred crore"));
  it("reads 11000", () => expect(numberWords(11000)).toBe("eleven thousand"));
});
