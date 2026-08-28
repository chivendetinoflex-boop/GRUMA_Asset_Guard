import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import { notify } from "@/lib/notifications";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/services/api";

const MAX_ROWS = 500;

type Lookup = {
  id: string;
  name?: string;
  code?: string;
  full_name?: string;
  email?: string;
  employee_no?: string;
};
type ImportRow = {
  rowNumber: number;
  payload: Record<string, unknown>;
  errors: string[];
  preview: string[];
};

type Props = {
  categories: Lookup[];
  departments: Lookup[];
  locations: Lookup[];
  suppliers: Lookup[];
  brands: Lookup[];
  people: Lookup[];
};

const aliases: Record<string, string[]> = {
  name: ["name", "asset", "assetname", "description", "assetdescription"],
  category: ["category", "categoryname", "categorycode"],
  brand: ["brand", "brandname"],
  model: ["model", "modelnumber"],
  serial_number: ["serial", "serialnumber", "serialno"],
  manufacturer: ["manufacturer", "maker"],
  barcode: ["barcode", "barcodenumber"],
  purchase_date: ["purchasedate", "datepurchased"],
  purchase_cost: ["purchasecost", "cost", "purchaseprice", "price"],
  currency: ["currency"],
  supplier: ["supplier", "vendor", "suppliername", "vendorname"],
  warranty_expiry: ["warrantyexpiry", "warrantyend", "warrantyexpirydate"],
  department: ["department", "departmentname", "departmentcode"],
  location: ["location", "officelocation", "branch"],
  custodian: ["custodian", "employee", "assignedto", "assignee", "employeeemail", "employeeno"],
  assigned_date: ["assigneddate", "dateassigned"],
  expected_return_date: ["expectedreturndate", "returndate"],
  condition: ["condition"],
  status: ["status"],
  useful_life_years: ["usefullife", "usefullifeyears", "lifeyears"],
  depreciation_method: ["depreciationmethod", "depreciation"],
  residual_value: ["residualvalue", "salvagevalue"],
  notes: ["notes", "remarks", "comments"],
};

const normalize = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const text = (value: unknown) => String(value ?? "").trim();
const enumValue = (value: unknown) => text(value).toLowerCase().replace(/\s+/g, "_");

function dateValue(value: unknown) {
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed)
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
  }
  const valueText = text(value);
  if (!valueText) return "";
  const parsed = new Date(valueText);
  return Number.isNaN(parsed.getTime()) ? valueText : parsed.toISOString().slice(0, 10);
}

function findHeader(headers: string[], key: string) {
  const accepted = new Set(aliases[key]);
  return headers.find((header) => accepted.has(normalize(header)));
}

function resolveReference(
  value: string,
  rows: Lookup[],
  label: string,
  errors: string[],
  allowText = false,
) {
  if (!value) return undefined;
  const match = rows.find((row) =>
    [row.name, row.code].some((candidate) => normalize(candidate) === normalize(value)),
  );
  if (!match && !allowText) errors.push(`${label} "${value}" was not found`);
  return match?.id;
}

function resolvePerson(value: string, rows: Lookup[], errors: string[]) {
  if (!value) return undefined;
  const match = rows.find((row) =>
    [row.full_name, row.email, row.employee_no].some(
      (candidate) => normalize(candidate) === normalize(value),
    ),
  );
  if (!match) errors.push(`Custodian "${value}" was not found`);
  return match?.id;
}

function parseRows(file: File, lookups: Props) {
  return file.arrayBuffer().then((buffer) => {
    const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error("The spreadsheet does not contain a worksheet");
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
      defval: "",
      raw: true,
    });
    if (!rows.length) throw new Error("The spreadsheet does not contain any asset rows");
    if (rows.length > MAX_ROWS) throw new Error(`Import up to ${MAX_ROWS} rows at a time`);

    const headers = Object.keys(rows[0]);
    const column = (row: Record<string, unknown>, key: string) => {
      const header = findHeader(headers, key);
      return header ? row[header] : "";
    };

    return rows.map((row, index) => {
      const errors: string[] = [];
      const name = text(column(row, "name"));
      if (!name) errors.push("Asset name is required");

      const categoryValue = text(column(row, "category"));
      const departmentValue = text(column(row, "department"));
      const locationValue = text(column(row, "location"));
      const supplierValue = text(column(row, "supplier"));
      const brandValue = text(column(row, "brand"));
      const custodianValue = text(column(row, "custodian"));
      const payload: Record<string, unknown> = {
        name,
        model: text(column(row, "model")) || undefined,
        serial_number: text(column(row, "serial_number")) || undefined,
        manufacturer: text(column(row, "manufacturer")) || undefined,
        barcode: text(column(row, "barcode")) || undefined,
        purchase_date: dateValue(column(row, "purchase_date")) || undefined,
        purchase_cost: text(column(row, "purchase_cost")) || undefined,
        currency: text(column(row, "currency")) || undefined,
        warranty_expiry: dateValue(column(row, "warranty_expiry")) || undefined,
        assigned_date: dateValue(column(row, "assigned_date")) || undefined,
        expected_return_date: dateValue(column(row, "expected_return_date")) || undefined,
        condition: enumValue(column(row, "condition")) || undefined,
        status: enumValue(column(row, "status")) || undefined,
        useful_life_years: text(column(row, "useful_life_years")) || undefined,
        depreciation_method: text(column(row, "depreciation_method")) || undefined,
        residual_value: text(column(row, "residual_value")) || undefined,
        notes: text(column(row, "notes")) || undefined,
        category_id: resolveReference(categoryValue, lookups.categories, "Category", errors),
        brand_id: resolveReference(brandValue, lookups.brands, "Brand", errors, true),
        brand: brandValue || undefined,
        supplier_id: resolveReference(supplierValue, lookups.suppliers, "Supplier", errors),
        department_id: resolveReference(departmentValue, lookups.departments, "Department", errors),
        location_id: resolveReference(locationValue, lookups.locations, "Location", errors),
        custodian_id: resolvePerson(custodianValue, lookups.people, errors),
      };
      return {
        rowNumber: index + 2,
        payload,
        errors,
        preview: [
          name,
          categoryValue,
          text(column(row, "serial_number")),
          custodianValue,
          departmentValue,
          locationValue,
        ],
      };
    });
  });
}

export function AssetImportDialog({
  categories,
  departments,
  locations,
  suppliers,
  brands,
  people,
}: Props) {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const lookups = { categories, departments, locations, suppliers, brands, people };

  const mutation = useMutation({
    mutationFn: async () => {
      const validRows = rows.filter((row) => row.errors.length === 0);
      let imported = 0;
      const failures: string[] = [];
      for (const row of validRows) {
        try {
          await api.createAsset(row.payload);
          imported += 1;
        } catch (error) {
          failures.push(
            `Row ${row.rowNumber}: ${error instanceof Error ? error.message : "Request failed"}`,
          );
        }
      }
      return { imported, failures, skipped: rows.length - validRows.length };
    },
    onSuccess: async ({ imported, failures, skipped }) => {
      await queryClient.invalidateQueries({ queryKey: ["assets"] });
      if (failures.length)
        notify.error(`${imported} imported; ${failures.length} failed. ${failures[0]}`);
      else
        notify.success(`${imported} assets imported${skipped ? `; ${skipped} rows skipped` : ""}`);
      if (!failures.length) {
        setOpen(false);
        setRows([]);
        setFileName("");
      }
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const invalidCount = rows.filter((row) => row.errors.length > 0).length;
  const validCount = rows.length - invalidCount;

  function reset() {
    setRows([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function selectFile(file?: File) {
    if (!file) return;
    try {
      setFileName(file.name);
      setRows(await parseRows(file, lookups));
    } catch (error) {
      reset();
      notify.error(error instanceof Error ? error.message : "Could not read spreadsheet");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) reset();
      }}
    >
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FileSpreadsheet className="h-4 w-4" /> Import spreadsheet
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Import asset register</DialogTitle>
          <DialogDescription>
            Upload an Excel or CSV register. Names, codes, emails, and employee numbers are matched
            to existing system records.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <input
            ref={inputRef}
            className="hidden"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(event) => void selectFile(event.target.files?.[0])}
          />
          <div className="flex flex-col gap-3 rounded-md border border-dashed p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Upload className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{fileName || "Choose a spreadsheet"}</p>
                <p className="text-xs text-muted-foreground">
                  Required column: Name. Maximum {MAX_ROWS} rows.
                </p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => inputRef.current?.click()}>
              Choose file
            </Button>
          </div>

          {rows.length ? (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <span>{rows.length} rows found</span>
                <span className="text-emerald-600">{validCount} ready to import</span>
                {invalidCount ? (
                  <span className="text-destructive">{invalidCount} need attention</span>
                ) : null}
              </div>
              <div className="max-h-72 overflow-auto rounded-md border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="p-2">Row</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Category</th>
                      <th className="p-2">Serial</th>
                      <th className="p-2">Custodian</th>
                      <th className="p-2">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.rowNumber} className="border-t align-top">
                        <td className="p-2 tabular-nums">{row.rowNumber}</td>
                        {row.preview.slice(0, 4).map((value, index) => (
                          <td key={index} className="max-w-40 truncate p-2">
                            {value || "-"}
                          </td>
                        ))}
                        <td
                          className={`p-2 ${row.errors.length ? "text-destructive" : "text-emerald-600"}`}
                        >
                          {row.errors.length ? row.errors.join("; ") : "Ready"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!validCount || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? "Importing..." : `Import ${validCount || ""} assets`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
