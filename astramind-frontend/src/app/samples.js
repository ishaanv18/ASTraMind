export const DIFF_SAMPLE = `diff --git a/api/users.py b/api/users.py
--- a/api/users.py
+++ b/api/users.py
@@ -10,7 +10,11 @@ from db import session
-def get_user(user_id):
-    return session.query(User).get(user_id)
+async def get_user(user_id, include_deleted=False):
+    user = await session.get(User, user_id)
+    if user is None or (user.deleted_at and not include_deleted):
+        raise HTTPException(status_code=404, detail="User not found")
+    return user
`;
