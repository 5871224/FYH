import { withSupabase } from "npm:@supabase/server@^1";
import { actorIdOf } from "../_shared/runtime.ts";



export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx: any) => {
    if (req.method !== "POST") return Response.json({ message: "Method Not Allowed" }, { status: 405 });
    try {
      const userId = actorIdOf(ctx);
      const result = await ctx.supabaseAdmin.rpc("save_meal_order", {
        p_user_id: userId, p_items: [], p_note: ""
      });
      if (result.error) throw new Error(result.error.message);
      return Response.json({ ok: true, cancelled: true, orderDate: result.data?.orderDate });
    } catch (error) {
      return Response.json({ message: error instanceof Error ? error.message : "取消訂餐失敗" }, { status: 400 });
    }
  })
};
