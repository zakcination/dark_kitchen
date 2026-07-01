"use client";

// Client-chosen delivery destination, shown in the menu header and (later) used to
// prefill checkout's deliveryType. ASYL_TAS → NEIGHBOR (соседи), OFFICE → COLLEAGUE.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type DeliveryLocation = "ASYL_TAS" | "OFFICE";

export const LOCATIONS: { id: DeliveryLocation; label: string; hint: string }[] = [
  { id: "ASYL_TAS", label: "Асыл Тас", hint: "Соседям" },
  { id: "OFFICE", label: "Офис", hint: "Коллегам" },
];

export const LOCATION_LABEL: Record<DeliveryLocation, string> = {
  ASYL_TAS: "Асыл Тас",
  OFFICE: "Офис",
};

type LocationState = {
  location: DeliveryLocation;
  setLocation: (l: DeliveryLocation) => void;
};

export const useLocation = create<LocationState>()(
  persist(
    (set) => ({ location: "ASYL_TAS", setLocation: (location) => set({ location }) }),
    { name: "iqo-location" },
  ),
);
