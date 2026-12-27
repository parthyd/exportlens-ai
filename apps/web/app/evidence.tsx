import { useState, useRef, useEffect } from "react";
import { Minus, Plus, ChevronLeft, ChevronRight } from "lucide-react";

type Sheet = { sheet: string; rows: { index: number; cells: string[] }[] };
type Props = {
  path: string;
  filename: string;
  location?: number;
  column?: number;
  box?: number[];
  field: string;
  value?: string;
};
function columnName(index: number): string {
  return index > 26
    ? columnName(Math.floor((index - 1) / 26)) +
        String.fromCharCode(65 + ((index - 1) % 26))
    : String.fromCharCode(64 + index);
}
function SheetView({ path, location, column }: Props) {
  const [sheet, set] = useState<Sheet>(),
    [failed, fail] = useState(false);
  const marked = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(path.replace("/work/file/", "/work/sheet/"), { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [path]);
  useEffect(() => {
    marked.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [location, column, sheet]);
  if (failed)
    return (
      <p>
        Sheet preview unavailable. Download the original to check the values.
      </p>
    );
  if (!sheet) return <p>Loading sheet…</p>;
  const width = Math.max(0, ...sheet.rows.map((r) => r.cells.length));
  return (
    <>
      <div className="tools">
        <b>{sheet.sheet}</b>
        <span>
          {location && column
            ? columnName(column) + location
            : location
              ? "Row " + location
              : "Active sheet"}
        </span>
      </div>
      <div className="paper">
        <table>
          <thead>
            <tr>
              <th>#</th>
              {Array.from({ length: width }, (_, i) => (
                <th key={i}>{columnName(i + 1)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((r) => (
              <tr
                key={r.index}
                className={location === r.index ? "selectedRow" : ""}
              >
                <th>{r.index}</th>
                {Array.from({ length: width }, (_, i) => {
                  const selected =
                    r.index === location && i + 1 === (column || 1);
                  return (
                    <td
                      ref={selected ? marked : undefined}
                      key={i}
                      className={selected && column ? "selectedCell" : ""}
                    >
                      {r.cells[i]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function PageView({ path, filename, location, field, box }: Props) {
  const pdf = /\.pdf$/i.test(filename);
  const [page, goto] = useState(location || 1),
    [count, total] = useState(1),
    [zoom, scale] = useState(100),
    [failed, fail] = useState(false),
    [ready, show] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    marker = useRef<HTMLElement>(null);
  const [document, load] = useState<import("pdfjs-dist").PDFDocumentProxy>();
  useEffect(() => {
    if (!pdf) return;
    let stopped = false,
      cleanup = () => {};
    import("pdfjs-dist")
      .then(async (lib) => {
        if (stopped) return;
        lib.GlobalWorkerOptions.workerSrc = "/api/pdf-worker.mjs";
        const task = lib.getDocument({ url: path, withCredentials: true });
        cleanup = () => {
          void task.destroy();
        };
        const doc = await task.promise;
        if (!stopped) {
          total(doc.numPages);
          load(doc);
        }
      })
      .catch(() => {
        if (!stopped) fail(true);
      });
    return () => {
      stopped = true;
      cleanup();
    };
  }, [pdf, path]);
  useEffect(() => {
    if (location) goto(Number(location));
  }, [location, field]);
  useEffect(() => {
    if (!document) return;
    let stopped = false,
      cancel = () => {};
    show(false);
    document
      .getPage(page)
      .then(async (p) => {
        if (stopped || !canvas.current) return;
        const size = p.getViewport({ scale: 1 });
        const viewport = p.getViewport({
          scale: Math.min(1700 / size.width, 2600 / size.height),
        });
        const target = canvas.current;
        target.width = viewport.width;
        target.height = viewport.height;
        const render = p.render({ canvas: target, viewport });
        cancel = () => render.cancel();
        await render.promise;
        if (!stopped) show(true);
      })
      .catch(() => {
        if (!stopped) fail(true);
      });
    return () => {
      stopped = true;
      cancel();
    };
  }, [document, page]);
  useEffect(() => {
    if (ready)
      marker.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [ready, field, page, zoom]);
  if (failed)
    return <p>Preview unavailable. Download the original for comparison.</p>;
  return (
    <>
      <div className="tools">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => goto(page - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          {page} / {count}
        </span>
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= count}
          onClick={() => goto(page + 1)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom <= 75}
          onClick={() => scale(zoom - 25)}
        >
          <Minus />
        </button>
        <span>{zoom}%</span>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= 225}
          onClick={() => scale(zoom + 25)}
        >
          <Plus />
        </button>
      </div>
      <div className="paper">
        {!ready && <p>Loading original…</p>}
        <div
          className="sheetPage"
          style={{
            width: zoom + "%",
            visibility: ready ? "visible" : "hidden",
          }}
        >
          {pdf ? (
            <canvas ref={canvas} aria-label={filename} />
          ) : (
            <img
              src={path}
              alt={filename}
              onLoad={() => show(true)}
              onError={() => fail(true)}
            />
          )}
          {box && page === location && (
            <mark
              ref={marker}
              aria-label="Source value"
              style={{
                left: box[0] * 100 + "%",
                top: box[1] * 100 + "%",
                width: box[2] * 100 + "%",
                height: box[3] * 100 + "%",
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}
export function Evidence(props: Props) {
  return (
    <section className="evidence" aria-label="Source document">
      {/\.(csv|xlsx)$/i.test(props.filename) ? (
        <SheetView {...props} />
      ) : (
        <PageView {...props} />
      )}
      <div className="reference">
        {props.field ? (
          <>
            <b>{props.field}</b> · {props.value || "No extracted value"}{" "}
            {props.location && !props.box && !props.column
              ? " · " +
                (/\.(csv|xlsx)$/i.test(props.filename) ? "Row " : "Page ") +
                props.location
              : ""}
          </>
        ) : (
          "Select a field to check its source."
        )}
      </div>
    </section>
  );
}
