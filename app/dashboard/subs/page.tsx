import type { Metadata } from "next";
import { DASHBOARD_TITLES } from "@/lib/page-title";

export const metadata: Metadata = { title: DASHBOARD_TITLES.subs };

export { default } from "./SubsClient";
