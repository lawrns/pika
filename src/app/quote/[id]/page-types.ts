export type Leg = {
  from: string; to: string; date: string; dep: string; arr: string;
  stops?: { airport: string; layover: string }[];
  duration: string; carrier: string; fare_brand: string; bags: string;
};
export type Stay = {
  type: string; provider: string; districts?: string[]; locations?: string[];
  monthly_eur?: number[]; nightly_eur?: number[]; total_nights: number;
};
