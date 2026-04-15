

# Plan: Publish App, Custom Domain & Favicon

## 1. Update Favicon
- Copy the uploaded image (`user-uploads://gross-profit.png`) to `public/favicon.png`
- Update `index.html` to reference `/favicon.png` instead of the default Lovable icon
- Remove any existing `public/favicon.ico` to prevent browser override

## 2. Publish the App
- Use Lovable's built-in publish to make the app live at a `.lovable.app` URL
- Set visibility to public so anyone with the link can access it

## 3. Custom Domain (Your Action Required)
To remove "lovable" from the URL, you need a **custom domain**. Two options:

- **Option A — Buy a domain through Lovable**: Available on paid plans. Go to Project Settings → Domains after publishing. Lovable handles DNS, SSL, everything automatically.
- **Option B — Connect your own domain**: If you already own a domain (e.g., from GoDaddy, Namecheap, Cloudflare), you can connect it via Project Settings → Domains after publishing. You'll need to add DNS records (A record + TXT record) at your domain provider.

There is no way to get a non-Lovable URL without owning/buying a custom domain — this is standard for any hosting platform.

## Summary of Code Changes
- Copy favicon image to `public/favicon.png`
- Edit `index.html` to use new favicon
- Delete `public/favicon.ico` if present
- Publish the project and set visibility to public

