import type { ReactNode } from "react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  caption: string;
  hideCaption?: boolean;
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  getRowKey: (row: T) => string | number;
}

export function DataTable<T>({
  caption,
  hideCaption = false,
  columns,
  data,
  getRowKey,
}: DataTableProps<T>) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full border-collapse text-left text-sm">
        <caption
          className={
            hideCaption
              ? "sr-only"
              : "border-b border-border px-4 py-3 text-left text-sm font-semibold text-foreground"
          }
        >
          {caption}
        </caption>
        <thead className="border-b border-border bg-muted/60 text-xs uppercase text-muted-foreground">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-3 font-semibold ${
                  col.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((row) => (
            <tr key={getRowKey(row)} className="hover:bg-muted/40">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 text-foreground ${
                    col.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
