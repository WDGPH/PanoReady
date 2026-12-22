import { expect, it } from "vitest";
import { defaultRules } from "../lib/rulesets";
import { applyValidationFixes, validateXml } from "../lib/validator";

it.each([
  ["123 Example Rang Apt 45", "123", "RANG", "45"],
  ["456 Example Sideroad Unit 78", "456", "SRD", "78"],
  ["123-4567 Example Byway", "4567", "BYWAY", "123"],
  ["789 Example Inlet", "789", "INLET", ""],
])("reviews %s before export", (raw, StreetNumber, StreetType, Unit) => {
  for (const field of ["StreetName", "StreetNumber"]) {
    if (!Unit && field === "StreetNumber") continue;
    const xml = "<SchoolUpload xmlns='http://ontario.ca'><Metadata/><School><Students><Student><Address><" + field + ">" + raw +
      "</" + field + "></Address></Student></Students></School></SchoolUpload>";
    const result = validateXml(xml, defaultRules);
    const issue = result.issues.find(i => i.field === field && i.repairProposal)!;
    expect(issue.autoFixable).toBe(false);
    const fixed = applyValidationFixes(xml, issue.repairProposal!.changes.map(change => ({
      issueId: issue.id, recordId: issue.recordId!, ruleId: issue.ruleId, appliedAt: 0,
      field: change.field, oldValue: change.currentValue, newValue: change.proposedValue,
    })));
    expect(validateXml(fixed).records[0].fields).toMatchObject({ StreetNumber, StreetType, Unit, StreetName: "Example" });
  }
});

it("never overwrites an existing unit or automatically splits a civic range", async () => {
  const { assessAddress } = await import("../lib/addressRules");
  for (const Unit of ["", "7"]) {
    const findings = assessAddress({ StreetNumber: "100-102 Example Road", Unit }, defaultRules, "test");
    expect(findings.some(f => f.autoFixable)).toBe(false);
    if (Unit) expect(findings[0].repairProposal?.changes).toEqual([]);
  }
});
