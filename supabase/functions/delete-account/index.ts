// Supabase Edge Function: delete-account (앱스토어 필수: 앱 안에서 계정 삭제)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: cors });
  await admin.from("records").delete().eq("user_id", user.id);
  await admin.from("gen_log").delete().eq("user_id", user.id);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  return new Response(JSON.stringify(error ? { error: error.message } : { ok: true }), { status: error ? 500 : 200, headers: { ...cors, "Content-Type": "application/json" } });
});
