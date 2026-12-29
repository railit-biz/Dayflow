import type { Metadata } from "next";
import { DASHBOARD_TITLES } from "@/lib/page-title";

export const metadata: Metadata = { title: DASHBOARD_TITLES.salary };

export { default } from "./SalaryClient";
