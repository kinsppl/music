import { Suspense } from "react";
import { BookingScreen, type BookingView } from "./booking-screens";
import { PageBody, Skeleton } from "./ui";

/*
 * Shared page body for /dashboard/bookings/[id]/… — the booking itself lives
 * in the browser (demo store), so the server only resolves the id.
 */
export function BookingRoute({ params, view }: { params: Promise<{ id: string }>; view: BookingView }) {
  return (
    <PageBody>
      <Suspense fallback={<Skeleton className="h-[640px]" />}>
        <Resolve params={params} view={view} />
      </Suspense>
    </PageBody>
  );
}

async function Resolve({ params, view }: { params: Promise<{ id: string }>; view: BookingView }) {
  const { id } = await params;
  return <BookingScreen id={id} view={view} />;
}
