import { useGoogleCalendar } from "@/data/useGoogleCalendar";
import { GoogleCalendarCard } from "./GoogleCalendarCard";

export const ConnectionsSection = () => <GoogleCalendarCard {...useGoogleCalendar()} />;
