import { useId, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Search, X } from "lucide-react";
import { ApiError } from "@/api/client";
import {
  useArchiveClientMutation,
  useClientsQuery,
  useUnarchiveClientMutation,
} from "@/api/clients";
import type { Client } from "@/api/types";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LiveNotification } from "@/components/LiveNotification";
import { Pagination } from "@/components/Pagination";
import { Skeleton } from "@/components/Skeleton";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { ClientFormDialog } from "./ClientFormDialog";

const PAGE_LIMIT = 20;

export function ClientsPage() {
  useDocumentTitle("Clients");

  const searchId = useId();
  const archivedId = useId();

  const [searchInput, setSearchInput] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Client | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const debouncedQuery = useDebouncedValue(searchInput, 300);

  const clientsQuery = useClientsQuery({
    q: debouncedQuery,
    archived: showArchived,
    page,
    limit: PAGE_LIMIT,
  });

  const archiveMutation = useArchiveClientMutation();
  const unarchiveMutation = useUnarchiveClientMutation();
  const isArchiving =
    archiveMutation.isPending || unarchiveMutation.isPending;

  const handleSearchChange = (value: string): void => {
    setSearchInput(value);
    setPage(1);
  };

  const handleArchivedToggle = (checked: boolean): void => {
    setShowArchived(checked);
    setPage(1);
  };

  const openCreate = (): void => {
    setEditingClient(null);
    setFormOpen(true);
  };

  const openEdit = (client: Client): void => {
    setEditingClient(client);
    setFormOpen(true);
  };

  const handleConfirmArchive = async (): Promise<void> => {
    if (!archiveTarget) {
      return;
    }
    setActionError(null);
    try {
      if (archiveTarget.isArchived) {
        await unarchiveMutation.mutateAsync(archiveTarget.id);
        setNotification(`Client « ${archiveTarget.name} » restauré.`);
      } else {
        await archiveMutation.mutateAsync(archiveTarget.id);
        setNotification(`Client « ${archiveTarget.name} » archivé.`);
      }
      setArchiveTarget(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Impossible de modifier le statut du client.",
      );
      setArchiveTarget(null);
    }
  };

  const columns: readonly DataTableColumn<Client>[] = [
    {
      key: "name",
      header: "Nom",
      render: (client) => (
        <div>
          <p className="font-medium text-foreground">{client.name}</p>
          {client.isArchived && (
            <span className="mt-0.5 inline-block rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Archivé
            </span>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (client) =>
        client.type === "ENTREPRISE" ? "Entreprise" : "Particulier",
    },
    {
      key: "niu",
      header: "NIU",
      render: (client) => client.niu ?? "—",
    },
    {
      key: "contact",
      header: "Contact",
      render: (client) => (
        <div className="text-xs text-muted-foreground">
          {client.email && <p>{client.email}</p>}
          {client.phone && <p>{client.phone}</p>}
          {!client.email && !client.phone && <span>—</span>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (client) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => openEdit(client)}
            aria-label={`Modifier ${client.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Modifier</span>
          </Button>
          <Button
            variant={client.isArchived ? "secondary" : "outline"}
            onClick={() => setArchiveTarget(client)}
            aria-label={
              client.isArchived
                ? `Restaurer ${client.name}`
                : `Archiver ${client.name}`
            }
          >
            {client.isArchived ? (
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Archive className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{client.isArchived ? "Restaurer" : "Archiver"}</span>
          </Button>
        </div>
      ),
    },
  ];

  const items = clientsQuery.data?.items ?? [];
  const total = clientsQuery.data?.total ?? 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Clients</h1>
          <p className="text-sm text-muted-foreground">
            Gérez vos clients particuliers et entreprises pour vos devis et
            factures.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouveau client</span>
        </Button>
      </div>

      <LiveNotification
        message={notification}
        onClose={() => setNotification(null)}
      />

      {actionError && (
        <ErrorState
          title="Action impossible"
          message={actionError}
          onRetry={() => setActionError(null)}
        />
      )}

      {/* Filtres */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-1.5">
          <label
            htmlFor={searchId}
            className="block text-sm font-medium text-foreground"
          >
            Rechercher un client
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Nom, email ou NIU…"
              className="block min-h-11 w-full rounded-md border border-input bg-background py-2 pr-10 pl-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
            />
            {searchInput.length > 0 && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="Effacer la recherche"
                className="absolute top-1/2 right-1 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <label
          htmlFor={archivedId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-foreground"
        >
          <input
            id={archivedId}
            type="checkbox"
            checked={showArchived}
            onChange={(e) => handleArchivedToggle(e.target.checked)}
            className="h-4 w-4 rounded border-input accent-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          />
          <span>Afficher les clients archivés</span>
        </label>
      </div>

      {/* États de contenu */}
      {clientsQuery.isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
          <span className="sr-only">Chargement des clients…</span>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : clientsQuery.isError ? (
        <ErrorState
          message={
            clientsQuery.error instanceof ApiError
              ? clientsQuery.error.message
              : "Impossible de charger la liste des clients."
          }
          onRetry={() => void clientsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            debouncedQuery.trim().length > 0 || showArchived
              ? "Aucun client trouvé"
              : "Aucun client enregistré"
          }
          description={
            debouncedQuery.trim().length > 0 || showArchived
              ? "Essayez de modifier votre recherche ou vos filtres."
              : "Créez votre premier client pour commencer à facturer."
          }
          action={
            debouncedQuery.trim().length === 0 && !showArchived ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nouveau client</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Cartes mobiles */}
          <ul className="space-y-3 md:hidden">
            {items.map((client) => (
              <li
                key={client.id}
                className="rounded-lg border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {client.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {client.type === "ENTREPRISE"
                        ? "Entreprise"
                        : "Particulier"}
                      {client.niu ? ` • NIU : ${client.niu}` : ""}
                    </p>
                  </div>
                  {client.isArchived && (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      Archivé
                    </span>
                  )}
                </div>

                {(client.email || client.phone) && (
                  <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                    {client.email && <p>{client.email}</p>}
                    {client.phone && <p>{client.phone}</p>}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button variant="outline" onClick={() => openEdit(client)}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    <span>Modifier</span>
                  </Button>
                  <Button
                    variant={client.isArchived ? "secondary" : "outline"}
                    onClick={() => setArchiveTarget(client)}
                  >
                    {client.isArchived ? (
                      <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{client.isArchived ? "Restaurer" : "Archiver"}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {/* Tableau desktop */}
          <div className="hidden md:block">
            <DataTable
              caption="Liste des clients"
              hideCaption
              columns={columns}
              data={items}
              getRowKey={(client) => client.id}
            />
          </div>

          <Pagination
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      <ClientFormDialog
        open={formOpen}
        client={editingClient}
        onClose={() => setFormOpen(false)}
        onSaved={(msg) => setNotification(msg)}
      />

      <ConfirmDialog
        open={archiveTarget !== null}
        title={
          archiveTarget?.isArchived
            ? "Restaurer le client"
            : "Archiver le client"
        }
        description={
          archiveTarget?.isArchived
            ? `Le client « ${archiveTarget.name} » sera de nouveau disponible dans les sélections actives.`
            : `Le client « ${archiveTarget?.name ?? ""} » n'apparaîtra plus dans les sélections de nouveaux documents, mais restera visible sur les anciens.`
        }
        confirmLabel={archiveTarget?.isArchived ? "Restaurer" : "Archiver"}
        variant={archiveTarget?.isArchived ? "primary" : "destructive"}
        isLoading={isArchiving}
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setArchiveTarget(null)}
      />
    </section>
  );
}