import { useEffect, useRef } from "react";
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",

  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16",

  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6",

  gear: "M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.3 1.7v4.2l1.3 1.7-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.3-1.7V10L3 8.2l2-3.5L7 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",

  arrow: "M4 12h16m-6-6 6 6-6 6",
  plus: "M12 4v16M4 12h16",
  close: "M5 5l14 14M5 19L19 5",

  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
  upload: "M4 15v5h16v-5M12 16V3M7 8l5-5 5 5",

  download: "M4 15v5h16v-5M12 3v13M7 11l5 5 5-5",

  check: "M5 12l4 4L19 6",
  target: "M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l8-8m-3 0h3v3",

  brief: "M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v3",

  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",

  spark: "M10 3q0 8 8 9-8 1-8 9-1-8-8-9 8-1 8-9M19 2v6m-3-3h6",

  edit: "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
  up: "M6 18L18 6M7 6h11v11",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const observer = new ResizeObserver(() => {
      const w = cv.clientWidth,
        h = cv.clientHeight;
      if (!w || !h) return;

      cv.width = w * 2;
      cv.height = h * 2;
      const c = cv.getContext("2d")!;
      c.scale(2, 2);

      for (let j = 0; j < 52; j++) {
        const t = j / 51;
        c.beginPath();

        for (let x = -1; x <= w + 2; x += 2) {
          const z = x / w,
            y =
              h *
              (0.57 +
                0.31 * t -
                0.27 * Math.sin(6.4 * z - 2.9 * t + 2.5) -
                0.09 * Math.sin(11 * z + 2 * t - 1.5) -
                0.12 * z);

          c.lineTo(x, y);
        }

        c.strokeStyle =
          "rgba(241,189,99," + (0.16 + 0.58 * Math.pow(1 - t, 2)) + ")";
        c.lineWidth = 0.8;
        c.stroke();
      }
    });
    observer.observe(cv);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
