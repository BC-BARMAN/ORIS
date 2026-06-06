"use client";

import { create } from "zustand";
import { api } from "../lib/api";

// Debounce helper — delays execution until the user stops typing
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// Derive a sensible fetch limit based on active filters.
// Fetching 900 objects on every keystroke is wasteful; tighten the
// window when the user has already narrowed the result set.
function resolveLimit(filters) {
  const hasSearch = filters.search && filters.search.trim().length > 0;
  const hasType = filters.type && filters.type !== "all";
  const hasRegime = filters.regime && filters.regime !== "ALL";
  if (hasSearch) return "150";           // Search is already narrow
  if (hasType && hasRegime) return "300"; // Two filters applied
  if (hasType || hasRegime) return "500"; // One filter applied
  return "900";                           // No filters — full load
}

export const useOrisStore = create((set, get) => {
  // Debounced version of the actual fetch — fires 300 ms after last setFilters call
  const debouncedLoad = debounce(async () => {
    const { filters } = get();
    set({ loading: true, error: "" });
    try {
      const query = new URLSearchParams({
        search: filters.search,
        type: filters.type,
        regime: filters.regime,
        limit: resolveLimit(filters)
      });
      const [objects, summary, heatmap] = await Promise.all([
        api.get(`/orbital/objects?${query.toString()}`),
        api.get("/orbital/summary"),
        api.get("/orbital/heatmap")
      ]);
      set({
        objects: objects.data,
        summary: summary.data,
        heatmap: heatmap.data,
        meta: objects.meta,
        loading: false
      });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  }, 300);

  return {
    objects: [],
    summary: null,
    heatmap: [],
    meta: null,
    filters: {
      search: "",
      type: "all",
      regime: "ALL"
    },
    loading: false,
    error: "",

    // setFilters now triggers a debounced reload automatically
    setFilters: (filters) => {
      set({ filters: { ...get().filters, ...filters } });
      debouncedLoad();
    },

    // loadOrbital kept for explicit/manual calls (initial page load, refresh buttons)
    loadOrbital: async () => {
      const { filters } = get();
      set({ loading: true, error: "" });
      try {
        const query = new URLSearchParams({
          search: filters.search,
          type: filters.type,
          regime: filters.regime,
          limit: resolveLimit(filters)
        });
        const [objects, summary, heatmap] = await Promise.all([
          api.get(`/orbital/objects?${query.toString()}`),
          api.get("/orbital/summary"),
          api.get("/orbital/heatmap")
        ]);
        set({
          objects: objects.data,
          summary: summary.data,
          heatmap: heatmap.data,
          meta: objects.meta,
          loading: false
        });
      } catch (error) {
        set({ error: error.message, loading: false });
      }
    }
  };
});
