# LCS admin: how-to for execs

How to post events and keep the team page up to date on [lauriercs.org](https://lauriercs.org), without asking
eng. Everything happens at **[admin.lauriercs.org](https://admin.lauriercs.org)**. It works on a phone too.

- [Getting in](#getting-in)
- [Events](#events)
- [Team](#team)
- [Spreadsheets: export and import](#spreadsheets-export-and-import)
- [What shows on the site, and when](#what-shows-on-the-site-and-when)
- [When something goes wrong](#when-something-goes-wrong)

## Getting in

**Who can get in:** anyone in the **LCS Discord server** or the **LCS Notion workspace**. Nobody has to add you
by hand. If you're not in either, ask a VP of Engineering.

1. Go to [admin.lauriercs.org](https://admin.lauriercs.org).
2. Press **Continue with Discord** or **Continue with Notion** and sign in with the account that is in the LCS
   server or workspace.
3. The pass says **Checking your pass…**, then **Access granted**, and the Events page opens.

![The login page: a backstage pass with "Continue with Discord" and "Continue with Notion"](admin-guide/01-login.png)

**"You're not on the list (yet)"** means that account isn't in the LCS Discord server or Notion workspace. Join
it (or sign in with the account that is), then press **Check again**.

**Your pass lasts 7 days.** After that the dashboard shows **Your pass ran out**. Press **Renew with Discord** (or
Notion) and sign in again; nothing you saved is lost.

![The "Your pass ran out" message with the Renew button](admin-guide/02-pass-ran-out.png)

## Events

### Post an event

1. On **Events**, press **New event**.
2. Fill in the sheet. Only **Title** and **Date** are needed:
   - **Kind of event:** review session, social, career, workshop, hackathon or Meet the Pros.
   - **Time** and **Length:** leave the time empty if it isn't set yet. The length sets when it ends.
   - **Where:** pick the **Building** and type the **Room** (like `201`). Leave the building on "Not picked
     yet" and the site says "Location TBA". For a Zoom, Google Meet or Discord event, turn on **Online**: the
     building and room grey out, and you paste the **Meeting link** (or leave it empty until you have it).
     An older event shows the place it was saved with under the building until you pick one.
   - **Description:** what people should know, like what to bring. The buttons above it make text **bold**,
     _italic_, a link or a bullet list; **Preview** shows it the way the site will.
   - **What to expect:** tick food, snacks, drinks or speaker series, and add a **Dress code** if there is one.
   - **Link name:** the end of the event's address, like `lauriercs.org/events/spooktacular-2026`. Leave it
     empty and it's made from the title and year. Two events can't share one. Changing it later breaks links
     people already shared.
   - **Live stream or recording:** the YouTube link, if it's streamed.
   - **Colours:** the event's main and second colour, like `#ff9770` (paste them from the poster). Leave them
     empty to use the LCS yellow and pink. The small preview shows how they look together.
   - **Poster:** press **Choose a picture** (or drag one in). JPG, PNG, WebP or GIF, up to 5 MB.
3. The ticket on the right shows how the event will look as you type.
4. Press **Create event**. The ticket is stamped **Issued** and you're back on Events, which says
   `Saved "<your title>".`

![The new event form with the ticket preview beside it](admin-guide/03-new-event.png)

### Change or delete an event

1. On **Events**, find the event (the search box looks through titles) and press **Edit**. The page has five
   tabs, and each saves on its own. Switching tabs keeps what you've typed.
2. **Details**: change what you need and press **Save changes**. Only what you changed is saved. To swap the
   picture, press **Choose a different picture**. To take it off, press **Remove picture**.
3. **Speakers**: who speaks at the event, in the order the site shows them. Move someone with the arrows, take
   them off with ×, or press **Add a speaker** to search the guests and the team. Then press **Save speakers**.
   Someone who isn't a guest yet is added in **Guests** first. A guest's **Speaks at** changes the same list.
   Team members can be added too, but the site's speaker cards only show guests for now.
4. **On the page** has four parts, each with its own save button: **What's in store** (a few points on what the
   event has, each with an icon you can search for: what a talk covers, what a review goes over, what's planned at
   a social), **In collaboration with** (clubs and companies running it with us, picked from Companies),
   **Resources** (slides, recordings, practice exams: a link or a PDF/PowerPoint file, added and deleted straight
   away) and **Last time** (the earlier event it follows on from).
5. **Check-in** is for the door, and everything on it saves straight away. Turn check-in on with the switch: the
   event gets a 4-letter code, and people can check in from 15 minutes before it starts until it ends (it needs a
   start time). While it's open the tab has a green dot. The big counter shows how many are in the room, live.
   Press **Copy image** and paste the card into the intro slide, or **Download PNG**: phones scan its QR code, or
   people type the code at lauriercs.org/checkin. If the code gets out (say, a photo of the slide is posted),
   press **New code**; the old code and QR code stop working, so update the slide. Put the **Card for feedback**
   on the last slide: its QR code opens lauriercs.org/feedback on the same phone that checked in. To send people to a Google
   Form instead of checking them in here, press **Use a Google Form instead** and paste its link.
   Under that is the **Door list**, newest first and live. Press a column's heading to sort by it, and a first
   name to see everything about that person. **Add attendee** adds someone by their Laurier username (say their
   phone died), × takes someone off after asking, and **Export CSV** saves the list for FOSSA. **Import CSV** adds
   people from a file: an earlier export, or a Google Form's responses (Responses, then **Download responses**).
   It needs first name, last name and email columns, keeps every other column as an answer, and skips anyone
   already on the list. Check the order, then press **Import**.
   The top of **Events** shows the event check-in is about: **Live now** in green while it's open, with the count
   and the code, or **Next up** with when check-in opens. Press its button to go straight to the Check-in tab.
6. **Feedback** shows each response with the person's name and Laurier email. The average rating and how many
   checked-in people responded are at the top. Responses arrive live; press a column heading to sort, a comment to
   read it in full, or **Export CSV** to save the responses.
7. To delete an event, press **Delete** on it in the list, then **Delete** again to confirm. It's gone from the
   site straight away and can't be undone.

![The events list with Edit and Delete on each event](admin-guide/04-events-list.png)

## Team

### Add someone

1. On **Team**, press **Add member**.
2. Fill in the sheet. Only **Name** and **Department** are needed:
   - **Role:** like "VP of Events".
   - **Photo:** press **Choose a picture**, then drag the photo to centre their face and use **Zoom** to fit it
     in the circle. Press **Use this photo**.
   - **GitHub** and **LinkedIn:** paste the whole link, like `https://github.com/their-name`. Leave them empty if
     they don't have one.
   - **On the site:** on by default. Turn it off to add them without showing them yet.
3. The badge on the right shows how they'll look on the Team board.
4. Press **Add member**. The badge drops onto its lanyard and you're back on Team.

![The add member form with the badge preview beside it](admin-guide/05-add-member.png)

![Cropping a photo to fit the circle](admin-guide/06-crop-photo.png)

### Hide someone who has left

On **Team**, turn off the **On the site** switch on their badge. It saves straight away: the badge goes grey
and says **Hidden**, and they disappear from the site. Turn it back on to show them again.

To remove someone for good, press **Delete** on their badge, then **Delete** again to confirm.

![The Team board with one member hidden](admin-guide/07-team-hidden.png)

### Change someone's details

On **Team**, press **Edit** on their badge, change what you need and press **Save changes**.

## Photos

Every photo lives in **Photos**: photos from events, of speakers, and of the team. They're grouped by event,
newest first, with the ones that have no event yet at the bottom. Each photo shows whole, at its own shape. Use
**Small**, **Medium** and **Large** to see more photos at once or bigger ones.

### Upload photos

1. On **Photos**, press **Upload photos**.
2. Choose what every photo in this batch gets. You can change any single photo later:
   - **Event:** the event they were taken at, or **No event yet**.
   - **Guest in every photo:** a speaker who is in all of them, or **Nobody**.
   - **Team credits:** turn it on for photos of the team, to show them beside the credits on the site.
3. Press **Choose photos** and pick as many as you like. Photos straight from a phone are fine: each one is made
   smaller before it uploads.
4. Each photo says **Saved** when it's done. If any say **Failed**, the reason is underneath; press **Try the
   failed ones again**.

### Change a photo

On **Photos**, point at the photo and press the yellow pencil. On a phone, press the photo to select it, then
**Edit** in the bar at the bottom. You can:

- **Click the photo** to set its focus point, the yellow ring: the part that matters. Places with a fixed shape, like
  a speaker's card, crop around it. The photo itself is never cut.
- Write a **Description**. It's the photo's name here, and what screen readers say on the site.
- Change its **Event**, add or take off **Guests in it**, and turn **Team credits** on or off.

Press **Save photo**. **Delete photo** asks first, then goes back to Photos.

When you tag guests on a photo, only the speakers of its event are offered. If a photo has no event yet, set it
first. If its event has no speakers, add them on the event's **Speakers** tab, or in **Guests**, under **Speaks at**.

### Change many photos at once

On **Photos**, press each photo you want; a yellow frame and a tick mark it. Hold **Shift** and press another to
pick every photo in between too. **Select all** beside an event picks all of its photos. A bar at the bottom of the
screen then changes all of them at once:

- **Event**, **Guest**, **Describe** and **Credits** each open a panel with one field. Pick or type, then press its
  button (**Set event**, **Tag guest**, **Save description**, or **Add to team credits** / **Take out of credits**).
- **Delete** asks first.
- With one photo selected, **Edit** opens it.

Press the **×** to clear the selection.

### Put photos in order

The tabs at the top of **Photos** show the same photos three ways: **By event**, **Team credits** (the photos beside
the credits on the site, in the order the site shows them) and **Speakers** (each speaker's photos; their first is
the one on the Meet the Professionals spotlight).

Press **Arrange** beside a group, then drag the photos into order. You can also use the arrows on each photo, or
press **Space** on a photo, move it with the arrow keys and press **Space** again. The numbers show the new order.
Press **Save order**, or **Cancel** to leave it as it was. New photos go at the end until you arrange them.

## Guests

**Guests** is the guest book: every speaker who has come to LCS, with their company, when they last spoke and how
many events and photos they're in. Search by name, role or company.

- Speakers are in order of their latest talk, newest first. When they spoke comes from the events they're on, so
  to add a past speaker, make sure their event is in **Events**, then pick it under **Speaks at**.
- Anyone not on an event yet is listed first, under **Not on an event yet**, until you pick their event. Their
  photos can't be tagged until then.

### Add a guest

1. Press **Add guest**.
2. Fill in their **Name** (the only thing you must give), their **Role**, and a **LinkedIn or website** link.
3. Pick their **Company**. If it isn't in the list, add it on **Companies** first (**Manage companies** under the
   list takes you there), then come back and pick it.
4. Under **Speaks at**, add the events they spoke at. Their photos can only be tagged with them at these events.
5. Add a **Headshot** if you have one. It's cropped to a square when you choose it.
6. Press **Add guest**. They're signed into the guest book, and their line is marked.

### Change or delete a guest

Press the yellow pencil on their line. **Speaks at** shows their events: take one off with its ×, or add another.
**Their photos** says how many photos they're tagged in; press it to see them on **Photos**. **Delete guest** asks
first and says what they come off; on a computer the bin on their line does the same.

### Companies and their logos

**Companies** (top of Guests) lists every company with its logo and how many guests work there. **Add company**
or **Edit** opens the company's name, brand colour, link and logo.

- **Link** is their Instagram, Linktree or website, as a whole address starting `https://`. When they partner on
  an event, their chip under "In collaboration with" on the event's page opens it.
- **Delete**, on the company's row next to **Edit**, asks first. Its guests stay, with no company, and it comes
  off every event it was a partner on.

- Each company has two logos, one for each place it shows on the site: **Logo in a speaker's face** (framed round,
  filling the circle) and **Logo on the back of their card** (wide). Until the card has its own, it uses the face
  logo.
- **Choose a logo** opens it in a frame the shape of that place. Drag it to move it; zoom in to cut away empty space
  round it, or out to give it room. Below, you see it there, in the company's colour. Press **Use this framing**,
  then save.
- **Frame again** reopens the logo you chose or the saved one (for the card, the face logo if it has none yet), so
  you can frame it for that place without finding the file.
- A PNG with a see-through background looks best. SVG files aren't accepted.

## Spreadsheets: export and import

Handy for adding a whole term of events, a new exec team or a batch of speakers at once. It works the same on
**Events**, **Team**, **Guests** and **Companies**.

1. On the list, press **Export CSV**. You get a spreadsheet of everything there, hidden team members included.
   Pictures, posters and logos aren't in it.
2. Open it in Google Sheets or Excel and edit it:
   - **Change a row** to change that event or member. Leave its **id** as it is.
   - **Add a row with the id left empty** to add a new one.
   - Deleting a row does nothing: the event or member stays. Delete them in the admin instead.
   - Write dates as year-month-day, like `2026-11-20`, times like `7:30PM` or `19:30`, and `is_public` as `true`
     or `false`. Excel may change dates to `11/20/2026` when it saves. Use Google Sheets, or in Excel set the date
     column to **Text** before you type in it.
   - For events, write the **category** as its code or its name (`meet_the_pros` or `Meet the Pros`), the
     **format** as `in_person` or `online`, the **building_code** as a building the admin knows (like `BA`), and
     **highlights** with commas between them (`food, drinks`). Leave **slug** empty on a new event and one is made
     from its title and year.
   - For guests, write the **company** as its name on Companies. Add a new company there first.
3. Save it as a CSV file. Back in the admin, press **Import CSV**, then **Choose a CSV file**.
4. Check what it will do. The print order lists every new and updated row, with what changes under each one,
   and the tickets or badges they'll be come out beside it. Click or tap one to see all its fields: what stays
   is grey, the old value is crossed out and the new one is highlighted. If something in the file is wrong, the
   order comes back "Sent back" with every problem by its row number: fix them in the spreadsheet and choose the
   file again.
5. Press **Import**. Everything is saved at once, or, if anything goes wrong, nothing is.

Pictures and photos are added in the admin afterwards, with **Edit**.

## What shows on the site, and when

- **Events** and **team members who are on the site** show on lauriercs.org as soon as you save. Reload the page
  to see them.
- **Hidden** team members never show on the site, but stay in the admin so you can bring them back.
- Event times show exactly as saved, like "7:30PM".

## When something goes wrong

- **"… couldn't be saved."** Nothing is lost: what you typed is still on the form. Wait a moment and press save
  again.
- **"The door's jammed."** on the login: wait a minute and press **Try again**. If it keeps happening, sign out
  and sign back in.
- **Anything else, or it keeps failing:** message the eng team in the LCS Discord with what you were doing and a
  screenshot.
