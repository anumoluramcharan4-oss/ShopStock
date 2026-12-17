export const get = (k: string) => localStorage.getItem(k);
export const put = (k: string, v: string) => localStorage.setItem(k, v);
export const secure = {
  getItem: get,
  setItem: put,
  removeItem: (k: string) => localStorage.removeItem(k),
};
export async function csv(data: string) {
  const a = document.createElement("a");
  a.download = "ShopStock.csv";
  a.href = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
