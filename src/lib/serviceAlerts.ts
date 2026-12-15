export type ServiceInterval = 50 | 250 | 500 | 1000;

export type HmrServiceAlert = {
  interval: ServiceInterval;
  title: string;
  hoursSince: number;
  hoursRemaining: number;
  status: "OVERDUE" | "DUE_SOON" | "OK";
};

const SERVICE_DEFS: {
  interval: ServiceInterval;
  title: string;
  warnThreshold: number;
}[] = [
  { interval: 50, title: "Pin & Bush Greasing", warnThreshold: 10 },
  { interval: 250, title: "Engine Oil & Filters", warnThreshold: 25 },
  { interval: 500, title: "Hydraulic Oil & Filters", warnThreshold: 40 },
  { interval: 1000, title: "Transmission & Axle Oil", warnThreshold: 50 },
];

export function evaluateJcbServices(jcb: {
  runningHours: number;
  lastGreaseHrs?: number;
  lastService250Hrs: number;
  lastService500Hrs: number;
  lastService1000Hrs: number;
}): HmrServiceAlert[] {
  const lastMap: Record<ServiceInterval, number> = {
    50: jcb.lastGreaseHrs ?? 0,
    250: jcb.lastService250Hrs,
    500: jcb.lastService500Hrs,
    1000: jcb.lastService1000Hrs,
  };

  return SERVICE_DEFS.map((def) => {
    const hoursSince = Math.max(
      0,
      Math.round((jcb.runningHours - lastMap[def.interval]) * 10) / 10
    );
    const hoursRemaining = Math.round((def.interval - hoursSince) * 10) / 10;
    const status: HmrServiceAlert["status"] =
      hoursRemaining <= 0
        ? "OVERDUE"
        : hoursRemaining <= def.warnThreshold
        ? "DUE_SOON"
        : "OK";

    return {
      interval: def.interval,
      title: def.title,
      hoursSince,
      hoursRemaining,
      status,
    };
  });
}
