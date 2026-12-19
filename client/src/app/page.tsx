import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        Online &amp; counter ticket booking
      </p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        Shadhin Bus Ticket
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Book bus tickets online or at our counters for travel between
        Mirpur-12 and Vagga (Bhanga), in both directions.
      </p>
      <Button disabled size="lg">
        Trip search — coming in a later phase
      </Button>
      <p className="text-sm text-muted-foreground">
        Phase 03 development environment setup is in progress. Passenger
        booking, counter sales, and account features will be added in later
        phases.
      </p>
    </main>
  );
}
