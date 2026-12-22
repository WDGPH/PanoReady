import { useState } from "react";
import { analyzePhoneNumber } from "@/lib/phoneNumber";
import { fieldValueMeetsRules } from "@/lib/fieldValidation";
import type { RulesProfile } from "@/lib/types";

const contacts = [
  { label: "Student", number: "Phone", type: "PhoneType", guardian: "" },
  { label: "Guardian 1", number: "GuardianPhoneNumber", type: "GuardianPhoneType", guardian: "Guardian" },
  { label: "Guardian 2", number: "Guardian2PhoneNumber", type: "Guardian2PhoneType", guardian: "Guardian2" },
];

export default function PhoneAssignment({ fields, rules, stage }: {
  fields: Record<string, string>;
  rules: RulesProfile;
  stage: (changes: Record<string, string>) => void;
}) {
  const [owners, setOwners] = useState<Record<string, string>>({});
  const [types, setTypes] = useState<Record<string, string>>({});
  const parts = fields.Phone.split(/[;/,\n]/);
  if (parts.length < 2 || parts.length > 3) return null;
  const numbers: string[] = [];
  for (const part of parts) {
    if (!/^[+()\d.\s-]+(?:(?:ext(?:ension)?\.?|x|#)\s*\d{1,5})?\s*$/i.test(part)) return null;
    const parsed = analyzePhoneNumber(part);
    if (parsed.status === "invalid" || !fieldValueMeetsRules("Phone", parsed.value, rules)) return null;
    numbers.push(parsed.value);
  }
  if (new Set(numbers).size !== numbers.length) return null;

  // Never create a guardian or replace an occupied contact from the split.
  const available = contacts.filter(({ guardian, number, type }) => !guardian ||
    (fields[guardian] !== "" && rules.allowedRelationshipValues.includes(fields[guardian + "Relationship"])
      && !fields[number] && !fields[type]));
  if (available.length < numbers.length) return <span>Check guardian relationships and occupied phone fields before splitting.</span>;

  const changes: Record<string, string> = {};
  for (const number of numbers) {
    const contact = available.find(item => item.number === owners[number]);
    if (contact && rules.allowedPhoneTypeValues.includes(types[number])) {
      changes[contact.number] = number;
      changes[contact.type] = types[number];
    }
  }
  const ready = !!changes.Phone && Object.keys(changes).length === numbers.length * 2;
  return <details>
    <summary>Assign {numbers.length} numbers</summary>
    <p>Choose the student and confirm each contact and type.</p>
    {numbers.map(number => <div key={number} style={{ display: "grid", gap: 4, marginBottom: 8 }}>
      <strong>{number}</strong>
      <select className="input" aria-label={"Contact for " + number} value={owners[number] ?? ""}
        onChange={event => setOwners({ ...owners, [number]: event.target.value })}>
        <option value="">Choose contact</option>
        {available.map(item => <option key={item.number} value={item.number}
          disabled={owners[number] !== item.number && Object.values(owners).includes(item.number)}>{item.label}</option>)}
      </select>
      <select className="input" aria-label={"Type for " + number} value={types[number] ?? ""}
        onChange={event => setTypes({ ...types, [number]: event.target.value })}>
        <option value="">Choose type</option>
        {rules.allowedPhoneTypeValues.map(type => <option key={type}>{type}</option>)}
      </select>
    </div>)}
    <button type="button" className="btn" disabled={!ready} onClick={() => stage(changes)}>Stage assignments</button>
    <button type="button" className="btn" onClick={() => { setOwners({}); setTypes({}); }}>Reset choices</button>
  </details>;
}
