import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("confirm ownership and types before exporting separated numbers", async ({ page }) => {
  const sample = readFileSync("public/samples/stix-validation-demo.stix", "utf8")
    .replace(/<ns1:Phone type="HOME">204-555-0101x<\/ns1:Phone>/, "")
    .replace(/<ns1:Phone type="MOBILE">204-555-0102 ext ABC<\/ns1:Phone>/, "")
    .replace(">OTHER<", ">PARENT<")
    .replace("204-555-0103x12345", "204-555-0103x12345 / 2045550101; 2045550102");
  await page.goto("./");
  await page.locator("#xml-upload").setInputFiles({ name: "phones.xml", mimeType: "application/xml", buffer: Buffer.from(sample) });
  for (const name of ["Validate & Fix", "Automatic fixes", "Manual fixes"]) {
    await page.getByRole("button", { name, exact: true }).last().click();
  }
  await page.getByText("Assign 3 numbers").click();
  const stage = page.getByRole("button", { name: "Stage assignments" });
  await expect(stage).toBeDisabled();
  await page.getByLabel("Contact for 204-555-0101").selectOption("Phone");
  await page.getByText("Reset choices").click();
  await expect(page.getByLabel("Contact for 204-555-0101")).toHaveValue("");
  for (const [number, owner, type] of [
    ["204-555-0103x12345", "Guardian2PhoneNumber", "WORK"],
    ["204-555-0101", "Phone", "HOME"],
    ["204-555-0102", "GuardianPhoneNumber", "MOBILE"],
  ]) {
    await page.getByLabel("Contact for " + number).selectOption(owner);
    await page.getByLabel("Type for " + number).selectOption(type);
  }
  await stage.click();
  await page.getByRole("button", { name: "Apply fixes and view summary", exact: true }).click();
  await page.getByRole("button", { name: "Output", exact: true }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).first().click();
  const output = readFileSync((await (await downloading).path())!, "utf8");
  expect(output).toContain('type="HOME">204-555-0101<');
  expect(output).toContain('type="WORK">204-555-0103x12345<');
  expect(output).toContain('type="MOBILE">204-555-0102<');
});
