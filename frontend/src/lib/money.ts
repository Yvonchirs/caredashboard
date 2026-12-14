const rwf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const formatRwf = (amount: number) => `RWF ${rwf.format(amount)}`;
