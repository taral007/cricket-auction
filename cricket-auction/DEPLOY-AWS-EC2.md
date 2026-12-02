# 🚀 Put the demo on AWS (EC2) — step by step

This gets your cricket auction running on a small AWS server with a public link
anyone can open, like `http://13.234.56.78/`. Free-tier eligible — free for 12
months on a `t2.micro` / `t3.micro`.

No prior AWS experience needed. Total time ~15–20 minutes. You'll do three
things: **(A)** launch a server, **(B)** copy the app onto it, **(C)** run one
setup command.

> **Demo vs. real:** this is plain `http://` (no padlock) on a public IP — fine
> for a shared demo. A custom domain + `https://` is a later step, not needed now.

---

## A. Launch the server

1. Sign in at **https://console.aws.amazon.com** (create an account if needed —
   it asks for a card but the free tier won't charge for this).
2. In the search bar type **EC2** and open it. Top-right, pick a region close to
   you (e.g. **Mumbai / ap-south-1**).
3. Click **Launch instance**.
4. **Name:** `cricket-auction`.
5. **Application and OS Image:** choose **Ubuntu** (Ubuntu Server 24.04 LTS,
   marked *Free tier eligible*).
6. **Instance type:** choose one marked **Free tier eligible** (`t2.micro` or
   `t3.micro`).
7. **Key pair (login):** click **Create new key pair**, name it
   `cricket-key`, keep defaults (RSA / `.pem`), **Create**. Your browser
   downloads **`cricket-key.pem`** — remember where it saved (e.g. Downloads).
   You need this file to connect.
8. **Network settings** → click **Edit**, and tick / add these rules:
   - **Allow SSH traffic** — from **Anywhere** (so you can connect).
   - Click **Add security group rule**: Type **HTTP**, Port **80**, Source
     **Anywhere (0.0.0.0/0)**.  ← *this is what makes the demo reachable.*
9. Leave storage at the default (8 GB). Click **Launch instance**.
10. Click **View all instances**, wait until **Instance state = Running**, then
    click your instance and copy its **Public IPv4 address** (e.g. `13.234.56.78`).
    You'll use this below as `YOUR_IP`.

---

## B. Copy the app onto the server

Open a terminal **on your own computer** in the folder that has **both**
`cricket-key.pem` and `cricket-auction.zip` (move them into the same folder
first — e.g. your Downloads).

- **Windows:** open that folder, click the address bar, type `powershell`, Enter.
- **Mac:** right-click the folder → *New Terminal at Folder*.

Then run (replace `YOUR_IP` with the address from step A10):

```
scp -i cricket-key.pem cricket-auction.zip ubuntu@YOUR_IP:~/
```

> First time it asks "Are you sure you want to continue connecting?" — type
> **yes**, Enter.
>
> **Windows, if it says the key is "unprotected" / permissions error**, run these
> once (in the same folder) then retry the `scp` line:
> ```
> icacls cricket-key.pem /inheritance:r
> icacls cricket-key.pem /grant:r "$($env:USERNAME):(R)"
> ```
> **Mac, if it complains about permissions:** `chmod 400 cricket-key.pem` then retry.

---

## C. Connect and run one command

Still in the same terminal, connect to the server:

```
ssh -i cricket-key.pem ubuntu@YOUR_IP
```

(Type **yes** if asked.) Your prompt changes to `ubuntu@...` — you're now on the
server. Run these four lines:

```
sudo apt-get update && sudo apt-get install -y unzip
unzip cricket-auction.zip
cd cricket-auction
bash deploy/ec2-setup.sh
```

The last one takes a couple of minutes (installs Node, builds the app, starts
it). When it finishes it prints:

```
Done! Your demo is live.
Open and share:   http://YOUR_IP/
```

**Open that link in your browser** — and share it with anyone. Log in with the
demo accounts (password `password123`): `owner@demo.com`, `admin@demo.com`, or
usernames `mumbai` / `chennai` / `bangalore` / `kolkata`.

You can close the terminal — the app keeps running (and restarts itself if the
server reboots).

---

## Updating the demo later

When you send me changes and I give you a new `cricket-auction.zip`:

```
scp -i cricket-key.pem cricket-auction.zip ubuntu@YOUR_IP:~/
ssh -i cricket-key.pem ubuntu@YOUR_IP
rm -rf cricket-auction && unzip cricket-auction.zip && cd cricket-auction
bash deploy/ec2-setup.sh
```

(That keeps it simple. Your existing data lives in `server/data/` — the command
above replaces the folder, so if you want to keep live data between updates, tell
me and I'll give you a version that preserves it.)

---

## Money & housekeeping

- A `t2.micro`/`t3.micro` is **free for 12 months**. After that it's roughly a
  few dollars a month.
- **When you're done demoing**, stop charges: EC2 → select the instance →
  **Instance state → Stop** (keeps it, cheap) or **Terminate** (deletes it).
- **Heads up:** if you **Stop** then **Start**, the public IP usually changes. To
  keep a fixed address, allocate an **Elastic IP** (EC2 → Elastic IPs) and
  associate it — ask me and I'll walk you through it.

---

## If something doesn't work

- **Link won't open:** double-check the security group has the **HTTP port 80**
  rule from **Anywhere** (A8).
- **See what the server's doing:** connect again (step C) and run
  `pm2 logs cricket-auction`.
- Paste me whatever error you see and I'll pinpoint it — same as we did before.
