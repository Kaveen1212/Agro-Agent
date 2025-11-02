# Firebase Firestore Test Guide

## Quick Test to Verify Your Setup

### Step 1: Check Firebase Console

1. Go to: https://console.firebase.google.com/
2. Select project: **agronomists-agent**
3. Click **Firestore Database** in sidebar
4. Verify database is created (you should see "Cloud Firestore" page)

### Step 2: Check Security Rules

1. In Firestore, click **Rules** tab
2. Verify you have these rules:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /chats/{chatId} {
      allow read: if request.auth != null && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
      allow update: if request.auth != null && resource.data.userId == request.auth.uid;
      allow delete: if request.auth != null && resource.data.userId == request.auth.uid;
    }
  }
}
```

3. If not, copy the above and click **Publish**

### Step 3: Test in Your App

1. Open your app: http://localhost:5173
2. Open Browser DevTools (F12)
3. Go to **Console** tab
4. Login to your app
5. Send a message
6. Look for these logs:

```
Loading chat history for user: <your-user-id>
Loaded chats: 0 (or number of existing chats)
Creating new chat in Firestore
Chat saved with ID: <firestore-doc-id>
```

### Step 4: Verify in Firestore Console

1. Go back to Firebase Console → Firestore → **Data** tab
2. You should see:
   - Collection: `chats`
   - Documents: At least 1 document
3. Click the document to see:
   - `userId`: Your user UID
   - `title`: Your first message
   - `messages`: Array of messages
   - `timestamp`: Current date/time

### Step 5: Test Sidebar

1. In your app, click the hamburger menu (≡) in top-left
2. You should see your chat in the sidebar
3. The chat should have:
   - Title (first 50 chars of your message)
   - Timestamp (date/time)
   - Badge showing number of chats

### Step 6: Test Refresh

1. With sidebar open, note your chat
2. Press F5 to refresh the page
3. Wait for page to load
4. Open sidebar again
5. ✅ Your chat should still be there

## ⚠️ Common Issues & Solutions

### Issue 1: "No chats yet" in sidebar

**Possible causes:**
- Firebase not configured
- Security rules not set
- User not logged in
- Network error

**Debug:**
1. Check browser console for errors
2. Verify user is logged in (check auth state)
3. Go to Firebase Console → Data tab
4. Check if any documents exist

### Issue 2: Chat saves slowly or not at all

**Possible causes:**
- No Firestore index created
- Network latency
- Security rules blocking access

**Debug:**
1. Check console for index error
2. If you see index error, click the link to create it
3. Wait 2-5 minutes for index to build
4. Try again

### Issue 3: "Missing or insufficient permissions"

**Solution:**
1. Go to Firebase Console → Firestore → Rules
2. Copy the security rules from Step 2 above
3. Click **Publish**
4. Wait 1 minute
5. Hard refresh browser (Ctrl+Shift+R)

### Issue 4: Chat appears in sidebar but is empty

**Solution:**
1. This is normal for new chats
2. Chat will show messages once they're saved
3. Check console logs to verify save is happening

## 🎯 Expected Behavior (Like ChatGPT)

### When you send the first message:
- ✅ Chat appears in sidebar **immediately**
- ✅ Chat has title from your message
- ✅ "Saving..." indicator shows briefly
- ✅ No delay in UI

### When you send more messages:
- ✅ Messages appear instantly
- ✅ Chat updates in sidebar (title stays same)
- ✅ "Saving..." indicator may flash
- ✅ Smooth experience, no freezing

### When you refresh the page:
- ✅ Sidebar loads with all your chats
- ✅ Chats are sorted by most recent
- ✅ Click any chat to load it

### When you start a new chat:
- ✅ Click "New chat" button
- ✅ Current chat saves automatically
- ✅ Input clears
- ✅ Ready for new conversation

## 📊 Performance Metrics

Good performance should feel like:
- Message send: Instant
- Chat appears in sidebar: < 100ms
- Save to Firestore: < 500ms (background)
- Load chat history: < 1 second
- Refresh page: < 2 seconds

## 🔧 Advanced Debugging

### Check Network Requests

1. Open DevTools → Network tab
2. Filter by "firestore"
3. Send a message
4. You should see:
   - POST request to create document
   - Status 200 (success)
   - Response with document ID

### Check React State

1. Install React DevTools extension
2. Open DevTools → React tab
3. Find "Background" component
4. Check state values:
   - `messages`: Your current messages
   - `chatHistory`: Array of saved chats
   - `currentChatId`: Current chat ID
   - `isSaving`: Should be false (unless actively saving)

### Check Local Storage

1. Open DevTools → Application tab
2. Check Local Storage
3. Look for Firebase auth tokens
4. If missing, auth is not working

## ✅ Success Checklist

Your setup is working correctly if:

- [ ] Firestore database is created
- [ ] Security rules are published
- [ ] You can log in
- [ ] Sending message creates chat in sidebar
- [ ] Console shows "Chat saved with ID: ..."
- [ ] Firestore Console → Data shows your chat
- [ ] Refreshing page keeps chat history
- [ ] Logout and login restores chats
- [ ] No errors in browser console

## 🆘 Still Not Working?

If you've checked everything and it's still not working:

1. **Clear browser cache:**
   - Chrome: Ctrl+Shift+Delete → Clear all
   - Or use Incognito mode

2. **Check Firebase project:**
   - Verify correct project is selected
   - Check if billing is enabled (free tier should work)
   - Look for quota limits in Usage tab

3. **Restart dev server:**
   ```bash
   cd frontend
   npm run dev
   ```

4. **Check environment:**
   - Node.js version: 16+ recommended
   - Firebase package: v12.4.0 (check package.json)
   - Internet connection active

5. **Look for specific errors:**
   - "PERMISSION_DENIED" → Fix security rules
   - "NOT_FOUND" → Check collection name is "chats"
   - "UNAUTHENTICATED" → User not logged in
   - "FAILED_PRECONDITION" → Create index

## 📞 Getting Help

Share these details when asking for help:

1. Browser console errors (screenshot)
2. Network tab showing failed requests
3. Firebase Console → Data tab (screenshot)
4. Your security rules
5. User logged in? (yes/no)
6. Firestore database created? (yes/no)

---

**Last Updated:** 2025-10-17
**Version:** 2.0.0 (with optimistic updates)
