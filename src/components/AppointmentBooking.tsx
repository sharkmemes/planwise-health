import { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useAppointments, type Appointment } from "@/hooks/useAppointments";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

interface AppointmentBookingProps {
  nutritionistId?: string;
  nutritionistName?: string;
}

const timeSlots = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

const statusColors: Record<string, string> = {
  pending: "bg-warning/10 text-warning",
  confirmed: "bg-success/10 text-success",
  cancelled: "bg-destructive/10 text-destructive",
  completed: "bg-muted text-muted-foreground",
};

const AppointmentBooking = ({ nutritionistId, nutritionistName }: AppointmentBookingProps) => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const { appointments, isLoading, bookAppointment, updateAppointment } = useAppointments();
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");
  const [booking, setBooking] = useState(false);

  const isClient = hasRole("client");
  const isNutritionist = hasRole("nutritionist");

  const handleBook = async () => {
    if (!date || !time || !nutritionistId) return;
    setBooking(true);
    const scheduled = new Date(date);
    const [h, m] = time.split(":").map(Number);
    scheduled.setHours(h, m, 0, 0);

    try {
      await bookAppointment.mutateAsync({
        nutritionist_id: nutritionistId,
        scheduled_at: scheduled.toISOString(),
        notes: notes || undefined,
      });
      toast({ title: "Appointment booked!", description: `Scheduled for ${format(scheduled, "PPP")} at ${time}` });
      setDate(undefined);
      setTime("");
      setNotes("");
    } catch (err: any) {
      toast({ title: "Booking failed", description: err.message, variant: "destructive" });
    }
    setBooking(false);
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await updateAppointment.mutateAsync({ id, status });
      toast({ title: `Appointment ${status}` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const upcoming = appointments.filter(
    (a) => new Date(a.scheduled_at) >= new Date() && a.status !== "cancelled"
  );
  const past = appointments.filter(
    (a) => new Date(a.scheduled_at) < new Date() || a.status === "cancelled"
  );

  return (
    <div className="space-y-6">
      {/* Booking form - clients only */}
      {isClient && nutritionistId && (
        <Card className="surface-glow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Book Appointment</CardTitle>
            {nutritionistName && (
              <p className="text-sm text-muted-foreground">with Dr. {nutritionistName}</p>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-[200px] justify-start text-left font-normal", !date && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(d) => d < new Date() || d.getDay() === 0}
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-[140px] justify-start text-left font-normal", !time && "text-muted-foreground")}>
                    <Clock className="mr-2 h-4 w-4" />
                    {time || "Pick time"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-2" align="start">
                  <div className="grid grid-cols-3 gap-1">
                    {timeSlots.map((t) => (
                      <button
                        key={t}
                        onClick={() => setTime(t)}
                        className={cn(
                          "px-3 py-1.5 rounded text-xs font-medium transition-colors",
                          time === t ? "bg-primary text-primary-foreground" : "hover:bg-secondary text-foreground"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <Textarea
              placeholder="Any notes for the doctor (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />

            <Button onClick={handleBook} disabled={!date || !time || booking} className="w-full">
              {booking ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Book Appointment
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Upcoming appointments */}
      <Card className="surface-glow">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {upcoming.length > 0 ? "Upcoming Appointments" : "No Upcoming Appointments"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-3">
              {upcoming.map((appt) => (
                <div key={appt.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {isNutritionist
                        ? appt.client_profile?.full_name || "Patient"
                        : `Dr. ${appt.nutritionist_profile?.full_name || "Doctor"}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(appt.scheduled_at), "PPP")} at{" "}
                      {format(new Date(appt.scheduled_at), "HH:mm")} • {appt.duration_minutes}min
                    </p>
                    {appt.notes && <p className="text-xs text-muted-foreground mt-1">{appt.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={statusColors[appt.status] || ""}>{appt.status}</Badge>
                    {isNutritionist && appt.status === "pending" && (
                      <div className="flex gap-1">
                        <button onClick={() => handleStatusChange(appt.id, "confirmed")} className="p-1 rounded hover:bg-success/10">
                          <CheckCircle className="w-4 h-4 text-success" />
                        </button>
                        <button onClick={() => handleStatusChange(appt.id, "cancelled")} className="p-1 rounded hover:bg-destructive/10">
                          <XCircle className="w-4 h-4 text-destructive" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Past appointments */}
      {past.length > 0 && (
        <Card className="surface-glow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-muted-foreground">Past Appointments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {past.slice(0, 5).map((appt) => (
                <div key={appt.id} className="flex items-center justify-between p-2 rounded-lg opacity-60">
                  <div>
                    <p className="text-sm text-foreground">
                      {isNutritionist
                        ? appt.client_profile?.full_name || "Patient"
                        : `Dr. ${appt.nutritionist_profile?.full_name || "Doctor"}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(appt.scheduled_at), "PPP")}
                    </p>
                  </div>
                  <Badge className={statusColors[appt.status] || ""} variant="outline">{appt.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AppointmentBooking;
