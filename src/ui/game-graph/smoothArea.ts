/**
 * The outline of the area under a line, with soft corners. The curve never goes
 * past a point, so the graph can't show a lead that nobody had. Points are one
 * apart, and 100 is the bottom.
 */
export function smoothArea(values: number[]): string {
  const y = values.length > 1 ? values : [values[0] ?? 50, values[0] ?? 50];
  const slope = y.map((value, i) => {
    const before = value - (y[i - 1] ?? value);
    const after = (y[i + 1] ?? value) - value;
    // Flat at every peak and dip, and at both ends.
    if (before * after <= 0) return 0;
    return (2 * before * after) / (before + after);
  });
  const round = (value: number) => Number(value.toFixed(2));
  const curve = y
    .slice(1)
    .map((value, i) =>
      [
        `C${round(i + 1 / 3)},${round(y[i] + slope[i] / 3)}`,
        `${round(i + 2 / 3)},${round(value - slope[i + 1] / 3)}`,
        `${i + 1},${round(value)}`,
      ].join(" ")
    )
    .join("");
  return `M0,${round(y[0])}${curve}V100H0Z`;
}
