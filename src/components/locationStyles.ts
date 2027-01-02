/** Same content width as the industry cards section, so the card rows stay centred. */
export const locationContainerClass = "ph-gutter mx-auto w-full max-w-7xl px-6 md:px-12";

/** Fluid columns: 1 on mobile, 2 on tablet, 3 on desktop. There the last two cards, or the last four in two rows, stand in the middle. */
export const locationGridClass =
  "grid gap-8 sm:grid-cols-2 lg:grid-cols-6 lg:*:col-span-2 lg:[&>:nth-last-child(2):not(:nth-child(3n+2))]:col-start-2 lg:[&>:nth-last-child(4):nth-child(3n+1)]:col-start-2";
