import type { Metadata } from "next";
import { DASHBOARD_TITLES } from "@/lib/page-title";

export const metadata: Metadata = { title: DASHBOARD_TITLES.loan };

export { default } from "../loan/LoanClient";
