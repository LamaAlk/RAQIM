/** Brand-only loading indicator; no text, bitmap, or network request. */
export function DeskBookLoading() {
  return (
    <div role="status" aria-label="جارٍ التحميل" className="raqim-loading-screen">
      <div className="raqim-loading-mark" aria-hidden="true"><i/><i/><i/></div>
    </div>
  );
}
