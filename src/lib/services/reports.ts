import { format, parseISO } from "date-fns";
import { demoStore } from "@/lib/demo-store";
import { filterNetSalesInRange } from "@/lib/services/analytics";
import { getProductStockStatus } from "@/lib/services/products";

export type ReportTabId =
  | "daily_sales"
  | "monthly_sales"
  | "product_sales"
  | "category_sales"
  | "customer_sales"
  | "cashier_sales"
  | "payment_methods"
  | "purchases"
  | "profit_loss"
  | "stock_valuation"
  | "low_stock"
  | "stock_movements"
  | "dues"
  | "tax_summary";

export interface ReportFiltersInput {
  startDate: string;
  endDate: string;
  categoryId?: string;
  supplierId?: string;
  paymentMethod?: string;
  movementType?: string;
  duesType?: "all" | "receivables" | "payables";
}

export interface FullReportsBundle {
  currency: string;
  range: { startDate: string; endDate: string };
  dailySales: Array<{
    date: string;
    bills: number;
    subtotal: number;
    discounts: number;
    returns: number;
    tax: number;
    netSales: number;
    paid: number;
    due: number;
  }>;
  monthlySales: Array<{
    monthKey: string;
    monthLabel: string;
    bills: number;
    tax: number;
    returns: number;
    netSales: number;
    cogs: number;
    grossProfit: number;
  }>;
  productSales: Array<{
    productId: string;
    sku: string;
    productName: string;
    categoryName: string;
    quantitySold: number;
    returnedQty: number;
    revenue: number;
    cogs: number;
    grossProfit: number;
    marginPct: number;
  }>;
  categorySales: Array<{
    categoryId: string;
    categoryName: string;
    skusSold: number;
    unitsSold: number;
    revenue: number;
    cogs: number;
    grossProfit: number;
    sharePct: number;
  }>;
  customerSales: Array<{
    customerId: string;
    customerName: string;
    phone: string;
    bills: number;
    netSpend: number;
    paid: number;
    due: number;
    lastPurchase: string;
  }>;
  cashierSales: Array<{
    cashierId: string;
    cashierName: string;
    role: string;
    bills: number;
    netSales: number;
    avgBillValue: number;
    cashSales: number;
    digitalSales: number;
  }>;
  paymentMethods: Array<{
    method: string;
    label: string;
    bills: number;
    sharePct: number;
    netSales: number;
    amountPaid: number;
    dueAmount: number;
  }>;
  purchaseSuppliers: Array<{
    supplierId: string;
    supplierName: string;
    orders: number;
    itemsQty: number;
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    amountPaid: number;
    dueAmount: number;
  }>;
  profitLoss: {
    grossBilledRevenue: number;
    discountsGiven: number;
    returnsDeducted: number;
    netSalesIncludingTax: number;
    taxCollected: number;
    netSalesExcludingTax: number;
    costOfGoodsSold: number;
    grossProfit: number;
    grossMarginPct: number;
    totalPurchasesValue: number;
  };
  stockValuation: Array<{
    productId: string;
    sku: string;
    productName: string;
    categoryName: string;
    unit: string;
    currentStock: number;
    purchasePrice: number;
    sellingPrice: number;
    costValue: number;
    retailValue: number;
    potentialProfit: number;
  }>;
  lowStock: Array<{
    productId: string;
    sku: string;
    productName: string;
    supplierName: string;
    unit: string;
    currentStock: number;
    reorderLevel: number;
    status: "low_stock" | "out_of_stock" | "in_stock";
    suggestedReorderQty: number;
    estimatedCost: number;
  }>;
  stockMovements: Array<{
    id: string;
    date: string;
    productName: string;
    sku: string;
    movementType: string;
    quantityChange: number;
    userName: string;
    note: string;
  }>;
  dues: Array<{
    id: string;
    partyType: "Customer (Receivable)" | "Supplier (Payable)";
    partyName: string;
    phone: string;
    referenceNumber: string;
    date: string;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    status: string;
  }>;
  taxSummary: {
    outputTaxSales: number;
    inputTaxPurchases: number;
    netTaxPayable: number;
    slabs: Array<{
      taxRate: number;
      taxableSalesExTax: number;
      salesTaxCollected: number;
      taxablePurchasesExTax: number;
      purchaseTaxPaid: number;
    }>;
  };
}

export async function getFullReportsBundle(
  filters: ReportFiltersInput
): Promise<FullReportsBundle> {
  const state = demoStore.getState();
  const currency = state.business.currency || "INR";
  const { startDate, endDate } = filters;

  const netSales = filterNetSalesInRange(state, startDate, endDate).filter(
    (ns) =>
      !filters.paymentMethod ||
      filters.paymentMethod === "all" ||
      ns.sale.payment_method === filters.paymentMethod
  );

  // 1. Daily & 2. Monthly sales
  const dailyMap = new Map<
    string,
    {
      bills: number;
      subtotal: number;
      discounts: number;
      returns: number;
      tax: number;
      netSales: number;
      paid: number;
      due: number;
    }
  >();
  const monthlyMap = new Map<
    string,
    {
      bills: number;
      tax: number;
      returns: number;
      netSales: number;
      cogs: number;
      grossProfit: number;
    }
  >();

  for (const ns of netSales) {
    const dayKey = ns.sale.sale_date.slice(0, 10);
    const curD = dailyMap.get(dayKey) ?? {
      bills: 0,
      subtotal: 0,
      discounts: 0,
      returns: 0,
      tax: 0,
      netSales: 0,
      paid: 0,
      due: 0,
    };
    dailyMap.set(dayKey, {
      bills: curD.bills + 1,
      subtotal: curD.subtotal + ns.netSubtotal,
      discounts: curD.discounts + ns.netDiscount,
      returns: curD.returns + ns.refundTotal,
      tax: curD.tax + ns.netTax,
      netSales: curD.netSales + ns.netTotal,
      paid: curD.paid + ns.sale.amount_paid,
      due: curD.due + ns.sale.due_amount,
    });

    const monthKey = ns.sale.sale_date.slice(0, 7);
    const curM = monthlyMap.get(monthKey) ?? {
      bills: 0,
      tax: 0,
      returns: 0,
      netSales: 0,
      cogs: 0,
      grossProfit: 0,
    };
    monthlyMap.set(monthKey, {
      bills: curM.bills + 1,
      tax: curM.tax + ns.netTax,
      returns: curM.returns + ns.refundTotal,
      netSales: curM.netSales + ns.netTotal,
      cogs: curM.cogs + ns.totalCogs,
      grossProfit: curM.grossProfit + ns.grossProfit,
    });
  }

  const dailySales = Array.from(dailyMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, v]) => ({
      date,
      bills: v.bills,
      subtotal: Number(v.subtotal.toFixed(2)),
      discounts: Number(v.discounts.toFixed(2)),
      returns: Number(v.returns.toFixed(2)),
      tax: Number(v.tax.toFixed(2)),
      netSales: Number(v.netSales.toFixed(2)),
      paid: Number(v.paid.toFixed(2)),
      due: Number(v.due.toFixed(2)),
    }));

  const monthlySales = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, v]) => ({
      monthKey,
      monthLabel: format(parseISO(`${monthKey}-01T00:00:00`), "MMMM yyyy"),
      bills: v.bills,
      tax: Number(v.tax.toFixed(2)),
      returns: Number(v.returns.toFixed(2)),
      netSales: Number(v.netSales.toFixed(2)),
      cogs: Number(v.cogs.toFixed(2)),
      grossProfit: Number(v.grossProfit.toFixed(2)),
    }));

  // 3. Product-wise & 4. Category-wise sales
  const prodMap = new Map<
    string,
    {
      sku: string;
      productName: string;
      categoryId: string;
      categoryName: string;
      quantitySold: number;
      returnedQty: number;
      revenue: number;
      exTaxRevenue: number;
      cogs: number;
      grossProfit: number;
    }
  >();
  const catMap = new Map<
    string,
    {
      categoryName: string;
      skuSet: Set<string>;
      unitsSold: number;
      revenue: number;
      cogs: number;
      grossProfit: number;
    }
  >();

  for (const ns of netSales) {
    for (const line of ns.items) {
      const prod = state.products.find((p) => p.id === line.item.product_id);
      const catId = prod?.category_id ?? "uncategorized";
      if (
        filters.categoryId &&
        filters.categoryId !== "all" &&
        catId !== filters.categoryId
      ) {
        continue;
      }
      const cat = state.categories.find((c) => c.id === catId);
      const categoryName = cat?.name ?? "Uncategorized";

      const pCur = prodMap.get(line.item.product_id) ?? {
        sku: prod?.sku ?? "—",
        productName: prod?.name ?? line.item.product_name,
        categoryId: catId,
        categoryName,
        quantitySold: 0,
        returnedQty: 0,
        revenue: 0,
        exTaxRevenue: 0,
        cogs: 0,
        grossProfit: 0,
      };
      prodMap.set(line.item.product_id, {
        ...pCur,
        quantitySold: pCur.quantitySold + line.netQuantity,
        returnedQty: pCur.returnedQty + line.returnedQuantity,
        revenue: pCur.revenue + line.netRevenue,
        exTaxRevenue: pCur.exTaxRevenue + line.netSubtotalExTax,
        cogs: pCur.cogs + line.cogs,
        grossProfit: pCur.grossProfit + line.grossProfit,
      });

      const cCur = catMap.get(catId) ?? {
        categoryName,
        skuSet: new Set<string>(),
        unitsSold: 0,
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
      };
      cCur.skuSet.add(line.item.product_id);
      cCur.unitsSold += line.netQuantity;
      cCur.revenue += line.netRevenue;
      cCur.cogs += line.cogs;
      cCur.grossProfit += line.grossProfit;
      catMap.set(catId, cCur);
    }
  }

  const productSales = Array.from(prodMap.entries())
    .map(([productId, v]) => ({
      productId,
      sku: v.sku,
      productName: v.productName,
      categoryName: v.categoryName,
      quantitySold: v.quantitySold,
      returnedQty: v.returnedQty,
      revenue: Number(v.revenue.toFixed(2)),
      cogs: Number(v.cogs.toFixed(2)),
      grossProfit: Number(v.grossProfit.toFixed(2)),
      marginPct:
        v.exTaxRevenue > 0
          ? Number(((v.grossProfit / v.exTaxRevenue) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const totalCategoryRevenue = Array.from(catMap.values()).reduce(
    (s, c) => s + c.revenue,
    0
  );
  const categorySales = Array.from(catMap.entries())
    .map(([categoryId, v]) => ({
      categoryId,
      categoryName: v.categoryName,
      skusSold: v.skuSet.size,
      unitsSold: v.unitsSold,
      revenue: Number(v.revenue.toFixed(2)),
      cogs: Number(v.cogs.toFixed(2)),
      grossProfit: Number(v.grossProfit.toFixed(2)),
      sharePct:
        totalCategoryRevenue > 0
          ? Number(((v.revenue / totalCategoryRevenue) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 5. Customer-wise sales
  const custMap = new Map<
    string,
    {
      customerName: string;
      phone: string;
      bills: number;
      netSpend: number;
      paid: number;
      due: number;
      lastPurchase: string;
    }
  >();
  for (const ns of netSales) {
    const cid = ns.sale.customer_id ?? "walk-in";
    const cust = state.customers.find((c) => c.id === cid);
    const cur = custMap.get(cid) ?? {
      customerName: cust?.name ?? "Walk-in Customers",
      phone: cust?.phone ?? "—",
      bills: 0,
      netSpend: 0,
      paid: 0,
      due: 0,
      lastPurchase: ns.sale.sale_date,
    };
    custMap.set(cid, {
      ...cur,
      bills: cur.bills + 1,
      netSpend: cur.netSpend + ns.netTotal,
      paid: cur.paid + ns.sale.amount_paid,
      due: cur.due + ns.sale.due_amount,
      lastPurchase:
        ns.sale.sale_date > cur.lastPurchase
          ? ns.sale.sale_date
          : cur.lastPurchase,
    });
  }
  const customerSales = Array.from(custMap.entries())
    .map(([customerId, v]) => ({
      customerId,
      customerName: v.customerName,
      phone: v.phone,
      bills: v.bills,
      netSpend: Number(v.netSpend.toFixed(2)),
      paid: Number(v.paid.toFixed(2)),
      due: Number(v.due.toFixed(2)),
      lastPurchase: v.lastPurchase.slice(0, 10),
    }))
    .sort((a, b) => b.netSpend - a.netSpend);

  // 6. Cashier-wise sales
  const cashierMap = new Map<
    string,
    {
      cashierName: string;
      role: string;
      bills: number;
      netSales: number;
      cashSales: number;
      digitalSales: number;
    }
  >();
  for (const ns of netSales) {
    const uid = ns.sale.user_id ?? "unknown";
    const user = state.users.find((u) => u.id === uid);
    const cur = cashierMap.get(uid) ?? {
      cashierName: user?.profile.full_name ?? "Staff",
      role: user?.profile.role ?? "staff",
      bills: 0,
      netSales: 0,
      cashSales: 0,
      digitalSales: 0,
    };
    cashierMap.set(uid, {
      ...cur,
      bills: cur.bills + 1,
      netSales: cur.netSales + ns.netTotal,
      cashSales:
        cur.cashSales + (ns.sale.payment_method === "cash" ? ns.netTotal : 0),
      digitalSales:
        cur.digitalSales +
        (ns.sale.payment_method === "upi" || ns.sale.payment_method === "card"
          ? ns.netTotal
          : 0),
    });
  }
  const cashierSales = Array.from(cashierMap.entries())
    .map(([cashierId, v]) => ({
      cashierId,
      cashierName: v.cashierName,
      role: v.role,
      bills: v.bills,
      netSales: Number(v.netSales.toFixed(2)),
      avgBillValue:
        v.bills > 0 ? Number((v.netSales / v.bills).toFixed(2)) : 0,
      cashSales: Number(v.cashSales.toFixed(2)),
      digitalSales: Number(v.digitalSales.toFixed(2)),
    }))
    .sort((a, b) => b.netSales - a.netSales);

  // 7. Payment method report
  const totalSalesNet = netSales.reduce((s, x) => s + x.netTotal, 0);
  const methodNames: Record<string, string> = {
    cash: "Cash",
    upi: "UPI",
    card: "Card",
    bank_transfer: "Bank Transfer",
    credit: "Credit / Net Terms",
  };
  const pmMap = new Map<
    string,
    { bills: number; netSales: number; amountPaid: number; dueAmount: number }
  >();
  for (const ns of netSales) {
    const m = ns.sale.payment_method;
    const cur = pmMap.get(m) ?? {
      bills: 0,
      netSales: 0,
      amountPaid: 0,
      dueAmount: 0,
    };
    pmMap.set(m, {
      bills: cur.bills + 1,
      netSales: cur.netSales + ns.netTotal,
      amountPaid: cur.amountPaid + ns.sale.amount_paid,
      dueAmount: cur.dueAmount + ns.sale.due_amount,
    });
  }
  const paymentMethods = Array.from(pmMap.entries())
    .map(([method, v]) => ({
      method,
      label: methodNames[method] ?? method.toUpperCase(),
      bills: v.bills,
      sharePct:
        totalSalesNet > 0
          ? Number(((v.netSales / totalSalesNet) * 100).toFixed(1))
          : 0,
      netSales: Number(v.netSales.toFixed(2)),
      amountPaid: Number(v.amountPaid.toFixed(2)),
      dueAmount: Number(v.dueAmount.toFixed(2)),
    }))
    .sort((a, b) => b.netSales - a.netSales);

  // 8. Purchase report (supplier-wise)
  const filteredPurchases = state.purchases.filter((pur) => {
    if (pur.is_cancelled) return false;
    if (
      filters.supplierId &&
      filters.supplierId !== "all" &&
      pur.supplier_id !== filters.supplierId
    ) {
      return false;
    }
    return (
      (!startDate || pur.purchase_date >= startDate) &&
      (!endDate || pur.purchase_date <= endDate)
    );
  });

  const supMap = new Map<
    string,
    {
      supplierName: string;
      orders: number;
      itemsQty: number;
      subtotal: number;
      taxAmount: number;
      totalAmount: number;
      amountPaid: number;
      dueAmount: number;
    }
  >();
  for (const pur of filteredPurchases) {
    const sid = pur.supplier_id ?? "unassigned";
    const sup = state.suppliers.find((s) => s.id === sid);
    const itemsQty = state.purchaseItems
      .filter((pi) => pi.purchase_id === pur.id)
      .reduce((sum, pi) => sum + pi.quantity, 0);
    const cur = supMap.get(sid) ?? {
      supplierName: sup?.name ?? "Unassigned Supplier",
      orders: 0,
      itemsQty: 0,
      subtotal: 0,
      taxAmount: 0,
      totalAmount: 0,
      amountPaid: 0,
      dueAmount: 0,
    };
    supMap.set(sid, {
      ...cur,
      orders: cur.orders + 1,
      itemsQty: cur.itemsQty + itemsQty,
      subtotal: cur.subtotal + pur.subtotal,
      taxAmount: cur.taxAmount + pur.tax_amount,
      totalAmount: cur.totalAmount + pur.total_amount,
      amountPaid: cur.amountPaid + pur.amount_paid,
      dueAmount: cur.dueAmount + pur.due_amount,
    });
  }
  const purchaseSuppliers = Array.from(supMap.entries())
    .map(([supplierId, v]) => ({
      supplierId,
      supplierName: v.supplierName,
      orders: v.orders,
      itemsQty: v.itemsQty,
      subtotal: Number(v.subtotal.toFixed(2)),
      taxAmount: Number(v.taxAmount.toFixed(2)),
      totalAmount: Number(v.totalAmount.toFixed(2)),
      amountPaid: Number(v.amountPaid.toFixed(2)),
      dueAmount: Number(v.dueAmount.toFixed(2)),
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // 9. Profit & Loss summary
  const grossBilledRevenue = Number(
    netSales.reduce((s, x) => s + x.sale.total_amount, 0).toFixed(2)
  );
  const discountsGiven = Number(
    netSales.reduce((s, x) => s + x.netDiscount, 0).toFixed(2)
  );
  const returnsDeducted = Number(
    netSales.reduce((s, x) => s + x.refundTotal, 0).toFixed(2)
  );
  const netSalesIncludingTax = Number(totalSalesNet.toFixed(2));
  const taxCollected = Number(
    netSales.reduce((s, x) => s + x.netTax, 0).toFixed(2)
  );
  const netSalesExcludingTax = Number(
    Math.max(netSalesIncludingTax - taxCollected, 0).toFixed(2)
  );
  const costOfGoodsSold = Number(
    netSales.reduce((s, x) => s + x.totalCogs, 0).toFixed(2)
  );
  const grossProfit = Number(
    (netSalesExcludingTax - costOfGoodsSold).toFixed(2)
  );
  const grossMarginPct =
    netSalesExcludingTax > 0
      ? Number(((grossProfit / netSalesExcludingTax) * 100).toFixed(1))
      : 0;
  const totalPurchasesValue = Number(
    filteredPurchases.reduce((s, p) => s + p.total_amount, 0).toFixed(2)
  );

  // 10. Stock valuation report
  const stockValuation = state.products
    .filter(
      (p) =>
        p.is_active &&
        (!filters.categoryId ||
          filters.categoryId === "all" ||
          p.category_id === filters.categoryId)
    )
    .map((p) => {
      const cat = state.categories.find((c) => c.id === p.category_id);
      const costValue = Number((p.current_stock * p.purchase_price).toFixed(2));
      const retailValue = Number((p.current_stock * p.selling_price).toFixed(2));
      return {
        productId: p.id,
        sku: p.sku,
        productName: p.name,
        categoryName: cat?.name ?? "General",
        unit: p.unit,
        currentStock: p.current_stock,
        purchasePrice: p.purchase_price,
        sellingPrice: p.selling_price,
        costValue,
        retailValue,
        potentialProfit: Number((retailValue - costValue).toFixed(2)),
      };
    })
    .sort((a, b) => b.costValue - a.costValue);

  // 11. Low-stock & out-of-stock report
  const lowStock = state.products
    .filter((p) => {
      const th = p.reorder_level ?? state.settings.defaultReorderLevel;
      return (
        p.is_active &&
        p.current_stock <= th &&
        (!filters.supplierId ||
          filters.supplierId === "all" ||
          p.supplier_id === filters.supplierId)
      );
    })
    .map((p) => {
      const sup = state.suppliers.find((s) => s.id === p.supplier_id);
      const th = p.reorder_level ?? state.settings.defaultReorderLevel;
      const suggestedQty = Math.max(th * 2 - p.current_stock, 1);
      return {
        productId: p.id,
        sku: p.sku,
        productName: p.name,
        supplierName: sup?.name ?? "Unassigned",
        unit: p.unit,
        currentStock: p.current_stock,
        reorderLevel: th,
        status: getProductStockStatus(p),
        suggestedReorderQty: suggestedQty,
        estimatedCost: Number((suggestedQty * p.purchase_price).toFixed(2)),
      };
    })
    .sort((a, b) => a.currentStock - b.currentStock);

  // 12. Stock movement report
  const stockMovements = state.stockMovements
    .filter((mov) => {
      const dateOnly = mov.created_at.slice(0, 10);
      const inRange =
        (!startDate || dateOnly >= startDate) &&
        (!endDate || dateOnly <= endDate);
      const matchesType =
        !filters.movementType ||
        filters.movementType === "all" ||
        mov.movement_type === filters.movementType;
      return inRange && matchesType;
    })
    .map((mov) => {
      const prod = state.products.find((p) => p.id === mov.product_id);
      const user = state.users.find((u) => u.id === mov.user_id);
      return {
        id: mov.id,
        date: mov.created_at,
        productName: prod?.name ?? "Deleted Product",
        sku: prod?.sku ?? "—",
        movementType: mov.movement_type,
        quantityChange: mov.quantity_change,
        userName: user?.profile.full_name ?? "System",
        note: mov.note ?? "—",
      };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // 13. Customer receivables & supplier payables report
  const customerDueRows = state.sales
    .filter((s) => !s.is_cancelled && s.due_amount > 0)
    .map((s) => {
      const cust = state.customers.find((c) => c.id === s.customer_id);
      return {
        id: s.id,
        partyType: "Customer (Receivable)" as const,
        partyName: cust?.name ?? "Walk-in Customer",
        phone: cust?.phone ?? "—",
        referenceNumber: s.invoice_number,
        date: s.sale_date.slice(0, 10),
        totalAmount: s.total_amount,
        paidAmount: s.amount_paid,
        dueAmount: s.due_amount,
        status: s.payment_status,
      };
    });

  const supplierDueRows = state.purchases
    .filter((p) => !p.is_cancelled && p.due_amount > 0)
    .map((p) => {
      const sup = state.suppliers.find((s) => s.id === p.supplier_id);
      return {
        id: p.id,
        partyType: "Supplier (Payable)" as const,
        partyName: sup?.name ?? "Unassigned Supplier",
        phone: sup?.phone ?? "—",
        referenceNumber: p.invoice_number,
        date: p.purchase_date,
        totalAmount: p.total_amount,
        paidAmount: p.amount_paid,
        dueAmount: p.due_amount,
        status: p.payment_status,
      };
    });

  const duesFilter = filters.duesType ?? "all";
  const dues =
    duesFilter === "receivables"
      ? customerDueRows
      : duesFilter === "payables"
        ? supplierDueRows
        : [...customerDueRows, ...supplierDueRows].sort(
            (a, b) => b.dueAmount - a.dueAmount
          );

  // 14. Tax summary report (tax collected on sales vs tax paid on purchases, plus slab breakdown)
  const slabMap = new Map<
    number,
    {
      taxableSalesExTax: number;
      salesTaxCollected: number;
      taxablePurchasesExTax: number;
      purchaseTaxPaid: number;
    }
  >();

  for (const ns of netSales) {
    for (const item of ns.items) {
      const rate = item.item.tax_rate ?? 0;
      const cur = slabMap.get(rate) ?? {
        taxableSalesExTax: 0,
        salesTaxCollected: 0,
        taxablePurchasesExTax: 0,
        purchaseTaxPaid: 0,
      };
      slabMap.set(rate, {
        ...cur,
        taxableSalesExTax: cur.taxableSalesExTax + item.netSubtotalExTax,
        salesTaxCollected: cur.salesTaxCollected + item.netTax,
      });
    }
  }

  for (const pur of filteredPurchases) {
    const items = state.purchaseItems.filter((pi) => pi.purchase_id === pur.id);
    for (const pi of items) {
      const rate = pi.tax_rate ?? 0;
      const base = pi.quantity * pi.purchase_price;
      const taxPaid = Number(((base * rate) / 100).toFixed(2));
      const cur = slabMap.get(rate) ?? {
        taxableSalesExTax: 0,
        salesTaxCollected: 0,
        taxablePurchasesExTax: 0,
        purchaseTaxPaid: 0,
      };
      slabMap.set(rate, {
        ...cur,
        taxablePurchasesExTax: cur.taxablePurchasesExTax + base,
        purchaseTaxPaid: cur.purchaseTaxPaid + taxPaid,
      });
    }
  }

  const outputTaxSales = Number(taxCollected.toFixed(2));
  const inputTaxPurchases = Number(
    filteredPurchases.reduce((s, p) => s + p.tax_amount, 0).toFixed(2)
  );
  const netTaxPayable = Number((outputTaxSales - inputTaxPurchases).toFixed(2));

  const slabs = Array.from(slabMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([taxRate, v]) => ({
      taxRate,
      taxableSalesExTax: Number(v.taxableSalesExTax.toFixed(2)),
      salesTaxCollected: Number(v.salesTaxCollected.toFixed(2)),
      taxablePurchasesExTax: Number(v.taxablePurchasesExTax.toFixed(2)),
      purchaseTaxPaid: Number(v.purchaseTaxPaid.toFixed(2)),
    }));

  return {
    currency,
    range: { startDate, endDate },
    dailySales,
    monthlySales,
    productSales,
    categorySales,
    customerSales,
    cashierSales,
    paymentMethods,
    purchaseSuppliers,
    profitLoss: {
      grossBilledRevenue,
      discountsGiven,
      returnsDeducted,
      netSalesIncludingTax,
      taxCollected,
      netSalesExcludingTax,
      costOfGoodsSold,
      grossProfit,
      grossMarginPct,
      totalPurchasesValue,
    },
    stockValuation,
    lowStock,
    stockMovements,
    dues,
    taxSummary: {
      outputTaxSales,
      inputTaxPurchases,
      netTaxPayable,
      slabs,
    },
  };
}
