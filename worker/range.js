// Byte-range answers for the intro videos (public/intro → /intro/*).
//
// Cloudflare's static-asset handler answers every request for a file with a
// 200 and the whole body, even when the browser asks for part of it. Chrome
// copes, but Safari (and every browser on iOS) needs a 206 with the asked-for
// bytes before it will play a <video>. wrangler.jsonc sends /intro/* here
// first (`run_worker_first`) so these files get proper range answers. The
// files are at most ~6 MB, so slicing the whole body in memory is fine.

// Parses one "bytes=start-end" range against a body of `size` bytes.
// Returns { start, end } (inclusive), "unsatisfiable", or null when the
// header is missing or something we don't handle (e.g. several ranges), in
// which case the caller sends the whole file.
export const parseRange = (header, size) => {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (rawStart === "" && rawEnd === "") return null;

  let start;
  let end;
  if (rawStart === "") {
    // "bytes=-500": the last 500 bytes.
    const suffix = Number(rawEnd);
    if (suffix === 0) return "unsatisfiable";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === "" ? size - 1 : Math.min(Number(rawEnd), size - 1);
  }
  if (start >= size || start > end) return "unsatisfiable";
  return { start, end };
};

// Turns the asset handler's full 200 response into the right answer for
// `request`: 206 with the slice, 416 for a range past the end, or the full
// 200 (with Accept-Ranges, so players know they may ask for ranges).
export const withRangeSupport = async (request, response) => {
  if (response.status !== 200) return response;

  const headers = new Headers(response.headers);
  headers.set("Accept-Ranges", "bytes");
  const rangeHeader = request.headers.get("Range");
  if (!rangeHeader) {
    return new Response(response.body, { status: 200, headers });
  }

  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const range = parseRange(rangeHeader, size);

  if (range === null) {
    headers.set("Content-Length", String(size));
    return new Response(request.method === "HEAD" ? null : body, {
      status: 200,
      headers,
    });
  }
  if (range === "unsatisfiable") {
    headers.delete("Content-Length");
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  const { start, end } = range;
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(
    request.method === "HEAD" ? null : body.slice(start, end + 1),
    { status: 206, headers },
  );
};
