import { analyzeStreetNameSuffix } from "./addressRepair";
import { fieldValueMeetsRules } from "./fieldValidation";
import type { AddressRepairProposal, RulesProfile } from "./types";

/** A hyphen may denote a civic range. Always require confirmation of the whole split. */
export function completeStreet(fields: Record<string, string>, rules: RulesProfile, id: string) {
  for (const field of ["StreetNumber", "StreetName"]) {
    const raw = (fields[field] ?? "").trim();
    const match = raw.match(/^(?:(\d+)\s*[-–—]\s*)?(\d+)\s+(.+?)\s+([a-z]+)(?:\s+(?:apt\.?|unit)\s*#?([a-z0-9]+))?$/i);
    if (!match) continue;
    const [, prefix, number, name, type, trailing] = match;
    if (!prefix && !trailing && field === "StreetNumber") continue;
    const suffix = analyzeStreetNameSuffix({ StreetName: name + " " + type },
      rules.allowedStreetTypeValues, rules.allowedStreetDirectionValues);
    const code = suffix?.changes.find(change => change.field === "StreetType")?.proposedValue
      ?? (type.toUpperCase() === "SIDEROAD" ? "SRD" : type.toUpperCase());
    if (!prefix && !trailing && !rules.allowedStreetTypeValues.includes(code)) continue;

    const values: Record<string, string> = { StreetNumber: number, StreetName: name, StreetType: code };
    if (prefix || trailing) values.Unit = prefix || trailing;
    const conflict = Boolean(prefix && trailing) || Object.entries(values).some(([key, value]) =>
      !fieldValueMeetsRules(key, value, rules)
      || (key !== field && fields[key]?.trim() && fields[key].trim().toUpperCase() !== value.toUpperCase()));
    const proposal: AddressRepairProposal = {
      kind: "address", id, confidence: conflict ? "manual" : "review",
      title: "Review a complete street address",
      explanation: conflict ? "Check the full address manually. Some values conflict or do not meet field rules."
        : prefix ? "Confirm the first number is a unit. The hyphen could also indicate a civic range."
        : "Confirm the address components before applying them together.",
      changes: conflict ? [] : Object.entries(values)
        .filter(([key]) => key === field || !fields[key]?.trim())
        .map(([field, proposedValue]) => ({ field, proposedValue, currentValue: fields[field] ?? "" })),
    };
    return { field, proposal };
  }
}
