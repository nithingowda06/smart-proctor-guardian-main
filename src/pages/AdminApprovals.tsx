import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

 type Account = {
  id: string;
  role: "student" | "proctor";
  full_name: string;
  email: string;
  college?: string;
  id_card_url?: string;
  candidate_photo_url?: string;
  status: "pending" | "approved" | "rejected";
  submitted_at: string;
  reviewed_at?: string | null;
  reviewer?: string | null;
};

export default function AdminApprovals() {
  const { toast } = useToast();
  const [data, setData] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>("pending");
  const [role, setRole] = useState<string>("");
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  const rawBase = (import.meta as any).env?.VITE_DB_API_URL || "http://localhost:3002/api";
  const apiBase = rawBase.replace(/\/api\/?$/, "");

  async function load() {
    setLoading(true);
    try {
      const url = new URL(apiBase + "/admin/accounts");
      if (status) url.searchParams.set("status", status);
      if (role) url.searchParams.set("role", role);
      if (q) url.searchParams.set("q", q);
      const res = await fetch(url.toString());
      const rows = await res.json();
      if (!res.ok) throw new Error(rows?.error || "Failed to load accounts");
      setData(rows);
    } catch (e: any) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, role]);

  const filtered = useMemo(() => {
    if (!q) return data;
    const qq = q.toLowerCase();
    return data.filter((r) =>
      r.full_name?.toLowerCase().includes(qq) || r.email?.toLowerCase().includes(qq) || r.college?.toLowerCase().includes(qq)
    );
  }, [data, q]);

  async function doAction(id: string, action: "approve" | "reject") {
    try {
      const res = await fetch(`${apiBase}/admin/accounts/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewer: "admin@local" }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out?.error || `Failed to ${action}`);
      toast({ title: `Account ${action}d` });
      load();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-semibold">Admin Approvals</h1>
        <p className="text-sm text-slate-600">Review and approve or reject new registrations.</p>

        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-3 items-center">
              <div className="flex items-center gap-2">
                <Label className="text-sm">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="">All</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-sm">Role</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger className="w-40"><SelectValue placeholder="Role" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="proctor">Proctor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name/email/college" className="w-full md:w-80" />
              <Button variant="outline" onClick={load} disabled={loading}>Refresh</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Applications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">College</th>
                    <th className="py-2 pr-3">Submitted</th>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-b hover:bg-slate-50">
                      <td className="py-2 pr-3">{r.full_name}</td>
                      <td className="py-2 pr-3">{r.email}</td>
                      <td className="py-2 pr-3 capitalize">{r.role}</td>
                      <td className="py-2 pr-3">{r.college || "—"}</td>
                      <td className="py-2 pr-3">{new Date(r.submitted_at).toLocaleString()}</td>
                      <td className="py-2 pr-3">
                        {r.id_card_url ? (
                          <Button variant="outline" size="sm" onClick={() => setPreview(r.id_card_url!)}>View ID</Button>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        {r.candidate_photo_url ? (
                          <Button variant="outline" size="sm" onClick={() => setPreview(r.candidate_photo_url!)}>View Pic</Button>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => doAction(r.id, "approve")} disabled={loading || r.status === "approved"}>Approve</Button>
                          <Button size="sm" variant="destructive" onClick={() => doAction(r.id, "reject")} disabled={loading || r.status === "rejected"}>Reject</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="text-center text-slate-500 py-8">No applications found.</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!preview} onOpenChange={() => setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Image Preview</DialogTitle>
          </DialogHeader>
          {preview && (
            // eslint-disable-next-line jsx-a11y/alt-text
            <img src={preview} className="w-full rounded" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
