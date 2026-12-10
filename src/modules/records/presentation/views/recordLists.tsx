import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Dialog, Divider, IconButton, List, Menu, Portal, Searchbar, Text } from 'react-native-paper';

import { formatDate, formatQuantity } from '@/core/format/format';
import {
  MultiSelectField,
  Thumbnail,
  Button,
  DataTable,
  EmptyState,
  ErrorView,
  FormField,
  LoadingView,
  Pagination,
  Panel,
  Row,
  Screen,
  SelectField,
  PageIntro,
  StatusPill,
  palette,
  radius,
  spacing,
  supporting,
  useWideLayout,
} from '@/design-system';

import { DATE_RANGE_OPTIONS } from '@/core/time/dateRange';

import { useAllRecordsViewModel, type FeedRow } from '../viewmodels/useAllRecordsViewModel';
import { RecordPanel } from './recordPanel';
import { useExpenseListViewModel } from '../viewmodels/useExpenseViewModels';
import { usePaymentListViewModel } from '../viewmodels/usePaymentViewModels';
import { STOCK_FILTER_OPTIONS, useProductListViewModel } from '../viewmodels/useProductViewModels';
import type { useRecordFilters } from '../viewmodels/useRecordFilters';
import { useSalesListViewModel } from '../viewmodels/useSalesViewModels';

type ListShellProps = {
  searchPlaceholder: string;
  search: string;
  onSearch: (value: string) => void;
  actions: ReactNode;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  isEmpty: boolean;
  empty: ReactNode;
  children: ReactNode;
  header?: ReactNode;
  filters?: ReactNode;
  // The website: the line under the page title, with its actions.
  intro?: ReactNode;
};

export function ListShell({ searchPlaceholder, search, onSearch, actions, loading, error, onRetry, refreshing, onRefresh, isEmpty, empty, children, header, filters, intro }: ListShellProps) {
  const wide = useWideLayout();
  if (wide) {
    // The website: search, filters and actions on one toolbar, then a table that brings its own frame.
    return (
      <Screen>
        {intro}
        <Panel style={styles.filterCard}>
          {header}
          <View style={styles.toolbar}>
            <FormField label={searchPlaceholder} hideLabel placeholder={searchPlaceholder} value={search} onChangeText={onSearch} style={styles.toolbarSearch} />
            {filters}
            {actions ? <Row gap={spacing.sm}>{actions}</Row> : null}
          </View>
        </Panel>
        {loading ? <LoadingView /> : error ? <ErrorView message={error} onRetry={onRetry} /> : isEmpty ? empty : children}
      </Screen>
    );
  }
  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {header}
      <Row wrap>{actions}</Row>
      <Searchbar placeholder={searchPlaceholder} value={search} onChangeText={onSearch} style={styles.search} inputStyle={styles.searchInput} />
      {filters}
      {loading ? <LoadingView /> : error ? <ErrorView message={error} onRetry={onRetry} /> : isEmpty ? empty : <Panel style={styles.list}>{children}</Panel>}
    </Screen>
  );
}

const voidedPill = <StatusPill label="Voided" tone="danger" />;

type FilterState = ReturnType<typeof useRecordFilters>;

function RecordFilters({ filters }: { filters: FilterState }) {
  return (
    <Row gap={spacing.sm}>
      <View style={styles.filter}>
        <MultiSelectField label="Categories" values={filters.categories} options={filters.categoryOptions} onChange={filters.setCategories} allowOther={false} allLabel="Select all" emptyText="All categories" />
      </View>
      <View style={styles.filter}>
        <SelectField label="Date" value={filters.dateRange} options={DATE_RANGE_OPTIONS} onChange={filters.setDateRange} />
      </View>
    </Row>
  );
}

type SalesListProps = { header?: ReactNode; onCreate: () => void; onImport: () => void; onOpen: (id: string) => void };

export function SalesList({ header, onCreate, onImport, onOpen }: SalesListProps) {
  const vm = useSalesListViewModel();
  const wide = useWideLayout();
  return (
    <ListShell
      header={header}
      searchPlaceholder="Search sales"
      search={vm.filters.search}
      onSearch={vm.filters.setSearch}
      filters={<RecordFilters filters={vm.filters} />}
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.refresh}
      refreshing={vm.refreshing}
      onRefresh={vm.refresh}
      isEmpty={vm.items.length === 0}
      empty={<EmptyState illustration={vm.filters.isFiltered ? 'search' : 'ledger'} title={vm.filters.isFiltered ? 'No sales match your filters.' : 'No sales recorded yet.'} description={vm.filters.isFiltered ? undefined : 'Add your first sale to start seeing your revenue.'} />}
      actions={
        <>
          {vm.canCreate ? (
            <Button mode="contained" icon="plus" onPress={onCreate}>
              Add sale
            </Button>
          ) : null}
          <Button mode="outlined" icon="download" accessibilityLabel="Export CSV" onPress={vm.exportCsv} disabled={vm.items.length === 0}>
            Export
          </Button>
          {vm.canCreate ? (
            <Button mode="outlined" icon="upload" accessibilityLabel="Import CSV" onPress={onImport}>
              Import
            </Button>
          ) : null}
        </>
      }
    >
      {wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(sale) => sale.id}
          onRowPress={(sale) => onOpen(sale.id)}
          rowLabel={(sale) => `${sale.itemName}, ${vm.money(sale.totalAmount)}`}
          isMuted={(sale) => sale.status === 'voided'}
          columns={[
            { key: 'date', title: 'Date', render: (sale) => formatDate(sale.occurredOn), flex: 1 },
            { key: 'item', title: 'Item or service', render: (sale) => sale.itemName, flex: 2 },
            { key: 'category', title: 'Category', render: (sale) => sale.category, flex: 1.4 },
            { key: 'qty', title: 'Quantity', render: (sale) => `${formatQuantity(sale.quantity)}${sale.unit ? ` ${sale.unit}` : ''}`, align: 'right' },
            { key: 'price', title: 'Unit price', render: (sale) => vm.money(sale.unitPrice, sale.currency), align: 'right' },
            { key: 'payment', title: 'Payment', render: (sale) => (sale.status === 'voided' ? null : <PaymentPill label={vm.paymentLabel(sale.id)} />), flex: 1.1 },
            { key: 'total', title: 'Total', render: (sale) => (sale.status === 'voided' ? voidedPill : <Text style={styles.amount}>{vm.money(sale.totalAmount, sale.currency)}</Text>), align: 'right', flex: 1.2 },
          ]}
        />
      ) : vm.items.map((sale, index) => (
        <View key={sale.id}>
          {index > 0 ? <Divider /> : null}
          <RecordRow
            title={sale.itemName}
            subtitle={`${formatDate(sale.occurredOn)} · ${formatQuantity(sale.quantity)}${sale.unit ? ` ${sale.unit}` : ''} × ${vm.money(sale.unitPrice, sale.currency)}`}
            amount={vm.money(sale.totalAmount, sale.currency)}
            voided={sale.status === 'voided'}
            pill={<PaymentPill label={vm.paymentLabel(sale.id)} />}
            onPress={() => onOpen(sale.id)}
          />
        </View>
      ))}
    </ListShell>
  );
}

type ExpenseListProps = { header?: ReactNode; onCreate: () => void; onImport: () => void; onOpen: (id: string) => void };

export function ExpenseList({ header, onCreate, onImport, onOpen }: ExpenseListProps) {
  const vm = useExpenseListViewModel();
  const wide = useWideLayout();
  return (
    <ListShell
      header={header}
      searchPlaceholder="Search expenses"
      search={vm.filters.search}
      onSearch={vm.filters.setSearch}
      filters={<RecordFilters filters={vm.filters} />}
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.refresh}
      refreshing={vm.refreshing}
      onRefresh={vm.refresh}
      isEmpty={vm.items.length === 0}
      empty={<EmptyState illustration={vm.filters.isFiltered ? 'search' : 'ledger'} title={vm.filters.isFiltered ? 'No expenses match your filters.' : 'No expenses recorded yet.'} description={vm.filters.isFiltered ? undefined : 'Record what you spend to see a fuller picture.'} />}
      actions={
        <>
          {vm.canCreate ? (
            <Button mode="contained" icon="plus" onPress={onCreate}>
              Add expense
            </Button>
          ) : null}
          <Button mode="outlined" icon="download" accessibilityLabel="Export CSV" onPress={vm.exportCsv} disabled={vm.items.length === 0}>
            Export
          </Button>
          {vm.canCreate ? (
            <Button mode="outlined" icon="upload" accessibilityLabel="Import CSV" onPress={onImport}>
              Import
            </Button>
          ) : null}
        </>
      }
    >
      {wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(expense) => expense.id}
          onRowPress={(expense) => onOpen(expense.id)}
          rowLabel={(expense) => `${expense.description}, ${vm.money(expense.amount)}`}
          isMuted={(expense) => expense.status === 'voided'}
          columns={[
            { key: 'date', title: 'Date', render: (expense) => formatDate(expense.occurredOn), flex: 1 },
            { key: 'description', title: 'Description', render: (expense) => expense.description, flex: 2.2 },
            { key: 'category', title: 'Category', render: (expense) => expense.category, flex: 1.4 },
            {
              // EXP-01: how sure the amount is, in words.
              key: 'certainty',
              title: 'Amount certainty',
              render: (expense) =>
                expense.status === 'voided' ? voidedPill : expense.certainty === 'recorded' ? vm.certaintyLabel(expense) : <StatusPill label={vm.certaintyLabel(expense)} tone="warn" />,
              flex: 1.1,
            },
            { key: 'payment', title: 'Payment', render: (expense) => (expense.status === 'voided' ? null : <PaymentPill label={vm.paymentLabel(expense.id)} />), flex: 1.1 },
            { key: 'amount', title: 'Amount', render: (expense) => <Text style={[styles.amount, expense.status === 'voided' && styles.voided]}>{vm.money(expense.amount, expense.currency)}</Text>, align: 'right', flex: 1.2 },
          ]}
        />
      ) : vm.items.map((expense, index) => (
        <View key={expense.id}>
          {index > 0 ? <Divider /> : null}
          <RecordRow
            title={expense.description}
            subtitle={`${formatDate(expense.occurredOn)} · ${expense.category}${expense.certainty !== 'recorded' ? ` · ${vm.certaintyLabel(expense)} amount` : ''}`}
            amount={vm.money(expense.amount, expense.currency)}
            voided={expense.status === 'voided'}
            pill={<PaymentPill label={vm.paymentLabel(expense.id)} />}
            onPress={() => onOpen(expense.id)}
          />
        </View>
      ))}
    </ListShell>
  );
}

// SAL-05, PAY-11: paid, partly paid or not yet, from the record's payments.
function PaymentPill({ label }: { label: string | null }) {
  if (!label) return null;
  return <StatusPill label={label} tone={label === 'Paid' ? 'ok' : label === 'Partly paid' ? 'warn' : 'neutral'} />;
}

type AllRecordsProps = {
  header?: ReactNode;
  onAdd: (type: 'sale' | 'expense' | 'activity' | 'payment') => void;
  onOpen: (type: 'sale' | 'expense' | 'activity', id: string) => void;
  // The website's record panel: changing a sale or expense, and recording money against it.
  onEdit: (type: 'sale' | 'expense', id: string) => void;
  onRecordPayment: (type: 'sale' | 'expense', id: string) => void;
};

// REC-01 to REC-07: every record in one list, each with the figure its type has.
export function AllRecordsList({ header, onAdd, onOpen, onEdit, onRecordPayment }: AllRecordsProps) {
  const vm = useAllRecordsViewModel();
  const wide = useWideLayout();
  const [adding, setAdding] = useState(false);
  const addButton = vm.canCreate ? (
    <Button mode="contained" icon={wide ? undefined : 'plus'} onPress={() => setAdding(true)}>
      {wide ? 'Add a record' : 'Add record'}
    </Button>
  ) : null;
  // The website: the design's filters, each showing its value, at the widths it draws them.
  const wideFilters = (
    <>
      <View style={styles.typeFilter}>
        <MultiSelectField hideLabel label="Type" values={vm.types} options={vm.typeOptions} onChange={vm.setTypes} allowOther={false} allLabel="Select all" emptyText="All types" />
      </View>
      <View style={styles.categoryFilter}>
        <MultiSelectField hideLabel label="Category" values={vm.categories} options={vm.categoryOptions} onChange={vm.setCategories} allowOther={false} allLabel="Select all" emptyText="All categories" />
      </View>
      <View style={styles.dateFilter}>
        <SelectField hideLabel label="Date" value={vm.dateRange} options={DATE_RANGE_OPTIONS} onChange={vm.setDateRange} />
      </View>
      <Button compact onPress={vm.resetFilters}>
        Clear filters
      </Button>
    </>
  );
  const filters = wide ? wideFilters : (
    <Row gap={spacing.sm} wrap>
      <View style={styles.filter}>
        <MultiSelectField label="Type" values={vm.types} options={vm.typeOptions} onChange={vm.setTypes} allowOther={false} allLabel="Select all" emptyText="All types" />
      </View>
      <View style={styles.filter}>
        <MultiSelectField label="Category" values={vm.categories} options={vm.categoryOptions} onChange={vm.setCategories} allowOther={false} allLabel="Select all" emptyText="All categories" />
      </View>
      <View style={styles.filter}>
        <SelectField label="Date" value={vm.dateRange} options={DATE_RANGE_OPTIONS} onChange={vm.setDateRange} />
      </View>
      {vm.isFiltered ? (
        <Button compact icon="filter-remove-outline" onPress={vm.resetFilters}>
          Clear filters
        </Button>
      ) : null}
    </Row>
  );
  return (
    <ListShell
      header={header}
      searchPlaceholder="Search all records"
      search={vm.search}
      onSearch={vm.setSearch}
      filters={filters}
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.refresh}
      refreshing={vm.refreshing}
      onRefresh={vm.refresh}
      isEmpty={vm.rows.length === 0}
      empty={<EmptyState illustration={vm.isFiltered ? 'search' : 'ledger'} title={vm.isFiltered ? 'No records match your filters.' : 'No records yet.'} description={vm.isFiltered ? undefined : 'Add a sale, an expense or an activity to begin.'} />}
      intro={
        <PageIntro
          description="Everything you have sold, spent and done. Import and export sit on the Sales and Expenses tabs."
          aside={
            <Row gap={10}>
              <Button mode="contained-tonal" onPress={vm.exportCsv} loading={vm.exporting} disabled={vm.exporting || vm.rows.length === 0}>
                {vm.tickedCount > 0 ? `Export ${vm.tickedCount}` : 'Export'}
              </Button>
              {addButton}
            </Row>
          }
        />
      }
      actions={wide ? null : addButton}
    >
      {wide ? (
        // The website: a page of the table, and the chosen record in a panel beside it.
        <View style={styles.tableRow}>
          <View style={styles.tableColumn}>
            <DataTable
              rows={vm.pageRows}
              rowKey={(row) => row.key}
              selectedKey={vm.selected?.key ?? null}
              onRowPress={(row) => vm.select(vm.selected?.key === row.key ? null : row.key)}
              rowLabel={(row) => `${row.typeLabel}: ${row.title}, ${row.figure}`}
              isMuted={(row) => row.voided}
              sort={{ ...vm.sort, onSort: vm.sortBy }}
              selection={{
                isSelected: (row) => vm.isTicked(row.key),
                toggle: (row) => vm.toggleTick(row.key),
                allSelected: vm.pageTicked,
                toggleAll: vm.togglePage,
                label: (row) => `Select ${row.title}`,
                allLabel: 'Select all records',
              }}
              rowActions={(row) => <RowMenu row={row} onShow={() => vm.select(row.key)} onOpen={() => onOpen(row.type, row.id)} />}
              columns={[
                { key: 'date', title: 'Date', sortable: true, render: (row) => formatDate(row.occurredOn), flex: 0.9 },
                { key: 'title', title: 'Record', sortable: true, render: (row) => <Text style={[styles.cellStrong, row.voided && styles.voided]}>{row.title}</Text>, flex: 2 },
                { key: 'type', title: 'Type', sortable: true, render: (row) => row.typeLabel, flex: 0.9 },
                { key: 'category', title: 'Category', sortable: true, render: (row) => row.category, flex: 1.2 },
                { key: 'status', title: 'Status', sortable: true, render: (row) => <RowStatus row={row} />, flex: 1.1 },
                // REC-07: money for sales and expenses, a quantity for activities.
                { key: 'figure', title: 'Amount or quantity', sortable: true, render: (row) => <Text style={[styles.amount, row.voided && styles.voided]}>{row.figure}</Text>, align: 'right', flex: 1.3 },
              ]}
            />
            <Pagination pager={vm.pager} />
          </View>
          {vm.selected ? (
            <View style={styles.panelColumn}>
              <RecordPanel
                row={vm.selected}
                onClose={() => vm.select(null)}
                onOpen={() => vm.selected && onOpen(vm.selected.type, vm.selected.id)}
                onEdit={() => vm.selected && vm.selected.type !== 'activity' && onEdit(vm.selected.type, vm.selected.id)}
                onRecordPayment={() => vm.selected && vm.selected.type !== 'activity' && onRecordPayment(vm.selected.type, vm.selected.id)}
              />
            </View>
          ) : null}
        </View>
      ) : (
        vm.rows.map((row, index) => (
          <View key={row.key}>
            {index > 0 ? <Divider /> : null}
            <RecordRow
              title={row.title}
              subtitle={`${row.typeLabel} · ${formatDate(row.occurredOn)}${row.category ? ` · ${row.category}` : ''}`}
              amount={row.figure}
              voided={row.voided}
              pill={row.status ? <StatusPill label={row.status} tone="neutral" /> : undefined}
              onPress={() => onOpen(row.type, row.id)}
            />
          </View>
        ))
      )}
      <AddRecordSheet visible={adding} onDismiss={() => setAdding(false)} onChoose={(type) => {
        setAdding(false);
        onAdd(type);
      }} />
    </ListShell>
  );
}

// The website's status chips, coloured as the design draws them.
function RowStatus({ row }: { row: FeedRow }) {
  if (row.voided) return <StatusPill label="Voided" tone="khaki" />;
  if (!row.status) return null;
  if (row.type === 'activity') return <StatusPill label={row.status} tone="neutral" />;
  return <StatusPill label={row.status} tone={row.status === 'Paid' ? 'ok' : row.status === 'Partly paid' ? 'warn' : 'danger'} />;
}

// The website: each row's Actions button, as in the design.
function RowMenu({ row, onShow, onOpen }: { row: FeedRow; onShow: () => void; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Menu
      visible={open}
      onDismiss={() => setOpen(false)}
      anchor={<IconButton icon="dots-horizontal" size={20} iconColor={supporting.mutedText} onPress={() => setOpen(true)} accessibilityLabel={`Actions for ${row.title}`} style={styles.menuButton} />}
    >
      <Menu.Item
        title="Show details"
        onPress={() => {
          setOpen(false);
          onShow();
        }}
      />
      <Menu.Item
        title={`Open ${row.typeLabel.toLowerCase()}`}
        onPress={() => {
          setOpen(false);
          onOpen();
        }}
      />
    </Menu>
  );
}

// REC-03: one "Add record" with each kind of record.
function AddRecordSheet({ visible, onDismiss, onChoose }: { visible: boolean; onDismiss: () => void; onChoose: (type: 'sale' | 'expense' | 'activity' | 'payment') => void }) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Add a record</Dialog.Title>
        <Dialog.Content>
          <List.Item title="Sale" description="Something you sold" left={(p) => <List.Icon {...p} icon="cash-plus" />} onPress={() => onChoose('sale')} />
          <List.Item title="Expense" description="A cost you incurred" left={(p) => <List.Icon {...p} icon="cash-minus" />} onPress={() => onChoose('expense')} />
          <List.Item title="Activity" description="Work done, such as eggs collected or deliveries" left={(p) => <List.Icon {...p} icon="clipboard-check-outline" />} onPress={() => onChoose('activity')} />
          <List.Item title="Payment" description="Money received or paid" left={(p) => <List.Icon {...p} icon="swap-horizontal" />} onPress={() => onChoose('payment')} />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancel</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

type PaymentListProps = { header?: ReactNode; onCreate: () => void; onOpen: (id: string) => void; onManageMethods: () => void };

// Section 6: every money movement, in and out, kept apart from sales and expenses.
export function PaymentList({ header, onCreate, onOpen, onManageMethods }: PaymentListProps) {
  const vm = usePaymentListViewModel();
  const wide = useWideLayout();
  return (
    <ListShell
      header={header}
      searchPlaceholder="Search payments"
      search={vm.search}
      onSearch={vm.setSearch}
      filters={
        <View style={styles.filter}>
          <SelectField label="Show" value={vm.direction} options={vm.directionOptions} onChange={vm.setDirection} />
        </View>
      }
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.refresh}
      isEmpty={vm.items.length === 0}
      empty={<EmptyState illustration="ledger" title="No payments yet." description="Record money received for a sale, money paid for an expense, or standalone money such as a loan." />}
      actions={
        <>
          {vm.canCreate ? (
            <Button mode="contained" icon="plus" onPress={onCreate}>
              Record a payment
            </Button>
          ) : null}
          {vm.canManageMethods ? (
            <Button mode="outlined" icon="credit-card-settings-outline" onPress={onManageMethods}>
              Payment methods
            </Button>
          ) : null}
        </>
      }
    >
      {wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(item) => item.id}
          onRowPress={(item) => onOpen(item.id)}
          rowLabel={(item) => `${item.title}, ${item.amount}`}
          isMuted={(item) => item.voided}
          columns={[
            { key: 'what', title: 'What', render: (item) => item.title, flex: 1.6 },
            { key: 'detail', title: 'Date, method and reference', render: (item) => item.detail, flex: 2 },
            { key: 'status', title: 'Status', render: (item) => (item.voided ? voidedPill : null), flex: 0.8 },
            { key: 'amount', title: 'Amount', render: (item) => <Text style={[styles.amount, item.voided && styles.voided]}>{item.amount}</Text>, align: 'right', flex: 1.2 },
          ]}
        />
      ) : (
        vm.items.map((item, index) => (
          <View key={item.id}>
            {index > 0 ? <Divider /> : null}
            <RecordRow title={item.title} subtitle={item.detail} amount={item.amount} voided={item.voided} onPress={() => onOpen(item.id)} />
          </View>
        ))
      )}
    </ListShell>
  );
}

function RecordRow({ title, subtitle, amount, voided, pill, onPress }: { title: string; subtitle: string; amount: string; voided: boolean; pill?: ReactNode; onPress: () => void }) {
  return (
    <List.Item
      title={title}
      description={subtitle}
      onPress={onPress}
      titleStyle={voided ? styles.voided : undefined}
      right={() => (
        <View style={styles.rowEnd}>
          <Text style={[styles.amount, voided && styles.voided]}>{amount}</Text>
          {voided ? voidedPill : pill}
        </View>
      )}
    />
  );
}

// Products & Inventory: the catalogue, with what is in stock and what needs buying.
export function ProductListScreen({ onCreate, onOpen, header }: { onCreate: () => void; onOpen: (id: string) => void; header?: ReactNode }) {
  const vm = useProductListViewModel();
  const wide = useWideLayout();
  const stockFigures = vm.stock ? (
    <View style={styles.filterCard}>
      <View style={styles.tiles}>
        <View style={styles.tile}>
          <Text variant="labelMedium" style={styles.tileLabel}>Items you keep count of</Text>
          <Text variant="titleLarge" style={styles.amount}>{vm.stock.stockedCount}</Text>
        </View>
        <View style={styles.tile}>
          <Text variant="labelMedium" style={styles.tileLabel}>Need restocking</Text>
          <Text variant="titleLarge" style={[styles.amount, vm.stock.restockCount > 0 && styles.warnFigure]}>{vm.stock.restockCount}</Text>
        </View>
        <View style={styles.tile}>
          <Text variant="labelMedium" style={styles.tileLabel}>Stock value at cost</Text>
          <Text variant="titleLarge" style={styles.amount}>{vm.money(vm.stock.value)}</Text>
        </View>
      </View>
      {vm.stock.restock.length > 0 ? (
        <Text style={styles.restockLine}>
          Running low: {vm.stock.restock.map((product) => `${product.name} (${vm.stockOf(product).text})`).join(', ')}
        </Text>
      ) : null}
    </View>
  ) : null;
  const stockFilter = vm.stock ? <SelectField label="Show" hideLabel={wide} value={vm.stockFilter} options={STOCK_FILTER_OPTIONS} onChange={(value) => vm.setStockFilter(value as typeof vm.stockFilter)} /> : null;
  return (
    <ListShell
      header={
        wide && stockFigures ? (
          <>
            {header}
            {stockFigures}
          </>
        ) : (
          header
        )
      }
      filters={wide ? (stockFilter ? <View style={styles.typeFilter}>{stockFilter}</View> : null) : (
        <>
          {stockFigures ? <Panel>{stockFigures}</Panel> : null}
          {stockFilter}
        </>
      )}
      searchPlaceholder="Search products and services"
      search={vm.search}
      onSearch={vm.setSearch}
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.retry}
      isEmpty={vm.items.length === 0}
      empty={
        vm.stockFilter === 'restock' ? (
          <EmptyState illustration="retail" title="Nothing needs restocking." description="Everything you keep count of is above its warning level." />
        ) : (
          <EmptyState illustration="retail" title="Nothing here yet." description="Add what you sell, so sales capture takes one tap." />
        )
      }
      actions={
        vm.canManage ? (
          <Button mode="contained" icon="plus" onPress={onCreate}>
            Add product or service
          </Button>
        ) : null
      }
    >
      {wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(product) => product.id}
          onRowPress={(product) => onOpen(product.id)}
          rowLabel={(product) => product.name}
          columns={[
            {
              key: 'name',
              title: 'Name',
              flex: 2.4,
              render: (product) => (
                <Row gap={spacing.sm}>
                  <Thumbnail uri={vm.imageFor(product)} size={32} fallbackIcon={product.kind === 'service' ? 'room-service-outline' : 'tag-outline'} />
                  <Text style={styles.cellStrong}>{product.name}</Text>
                </Row>
              ),
            },
            { key: 'kind', title: 'Type', render: (product) => (product.kind === 'service' ? 'Service' : 'Product') },
            { key: 'stock', title: 'In stock', render: (product) => vm.stockOf(product).text },
            {
              key: 'status',
              title: 'Status',
              render: (product) => {
                const stock = vm.stockOf(product);
                if (!product.isActive) return <StatusPill label="Inactive" tone="neutral" />;
                return stock.state === 'low' || stock.state === 'out' ? <StatusPill label={stock.label} tone={stock.tone} /> : <StatusPill label="Active" tone="ok" />;
              },
            },
            { key: 'price', title: 'Selling price', render: (product) => <Text style={styles.amount}>{vm.money(product.sellingPrice)}</Text>, align: 'right', flex: 1.2 },
          ]}
        />
      ) : vm.items.map((product, index) => (
        <View key={product.id}>
          {index > 0 ? <Divider /> : null}
          <List.Item
            title={product.name}
            description={[`${vm.money(product.sellingPrice)} per ${product.unit}`, product.trackStock ? `${vm.stockOf(product).text} in stock` : null].filter(Boolean).join(' · ')}
            onPress={() => onOpen(product.id)}
            left={() => <Thumbnail uri={vm.imageFor(product)} size={40} fallbackIcon={product.kind === 'service' ? 'room-service-outline' : 'tag-outline'} />}
            right={() => {
              const stock = vm.stockOf(product);
              if (!product.isActive) return <StatusPill label="Inactive" tone="neutral" />;
              return stock.state === 'low' || stock.state === 'out' ? <StatusPill label={stock.label} tone={stock.tone} /> : null;
            }}
          />
        </View>
      ))}
    </ListShell>
  );
}

const styles = StyleSheet.create({
  search: { backgroundColor: supporting.white, borderWidth: 1, borderColor: supporting.line },
  searchInput: { minHeight: 0 },
  filter: { flex: 1, minWidth: 0 },
  // The website's filter widths, as the design draws them.
  typeFilter: { width: 150 },
  categoryFilter: { width: 170 },
  dateFilter: { width: 160 },
  menuButton: { margin: 0 },
  list: { padding: spacing.xs, gap: 0 },
  rowEnd: { alignItems: 'flex-end', justifyContent: 'center', gap: spacing.xs },
  amount: { fontWeight: '700', color: palette.deepTeal },
  voided: { textDecorationLine: 'line-through', color: supporting.mutedText },
  filterCard: { gap: spacing.lg },
  tableRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl },
  tableColumn: { flex: 1, minWidth: 0 },
  panelColumn: { width: 400, flexShrink: 0 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: palette.softMint, borderRadius: radius.xl, paddingVertical: 14, paddingHorizontal: 16 },
  tileLabel: { color: supporting.mutedText },
  warnFigure: { color: supporting.coralText },
  restockLine: { color: supporting.coralText, marginTop: spacing.sm },
  tileValue: { fontSize: 20, fontWeight: '600', letterSpacing: -0.4, color: palette.deepTeal },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  toolbarSearch: { flexGrow: 1, flexBasis: 260 },
  cellStrong: { fontSize: 14, fontWeight: '600', color: palette.deepTeal },
});
