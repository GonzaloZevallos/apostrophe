---
status: draft
---
## Goal

Give the photo form of a later part a module that turns whatever image a seller chooses into a Product photo and thumbnail that always fit the server's limits, plus the two refusal texts it will need.

It serves this job: "When I add or replace a Product's photo with whatever image I have on my device, I want the app to take it as it is, so I can have it ready to send to a Customer without shrinking or converting anything first."

This is part 7 of 12 of GH-2303. Nothing changes on screen yet.

## Acceptance criteria

- From one chosen file, `web/src/photo/reducePhoto.ts` returns both a JPEG photo and a JPEG thumbnail, or one typed "cannot be read as an image" refusal, never a partial or over-limit result.
- Every successful result is within the limits read from `web/src/photo/photoLimits.json`: photo long side at most 1600 px, thumbnail at most 256 px a side and 15,360 bytes, both together at most 307,200 bytes, with a value exactly at a limit accepted.
- A large image and a very tall image come out whole, with proportions kept to the nearest pixel and no side under 1 px, and their thumbnails are centred squares.
- A small image is not enlarged, neither as photo nor as thumbnail.
- A rotated image is read with `createImageBitmap` and `imageOrientation: 'from-image'`, and both results use the upright dimensions.
- A transparent image is painted on white in both results.
- An image that is too heavy gets lower quality first with its dimensions kept, and smaller dimensions only once the minimum quality is reached.
- A thumbnail that is too heavy follows the same order against its own limit and stays square.
- The search always ends, and an image that never fits ends in the typed refusal.
- An unreadable file and a failure while painting or encoding give the same typed refusal, with no uncaught error.
- The module has no refusal or special path for moving images.
- The module logs nothing, creates no `blob:` or `data:` address and adds no dependency.
- Decoding and encoding sit behind a small seam that tests replace, and behaviour tests go through the public function of `reducePhoto.ts`.
- A front test checks the values of `photoLimits.json`.
- The `refusals` namespace has `photoUnreadable`, which reads "This file does not work as a photo. Choose another one.", with `en-XA` and the baseline generated.
- The `refusals` namespace has `photoLimit`, which with count 65 reads "The limit is 65 photos. Remove another product's photo to add one.", takes the number from its `count` variable, and has `en-XA` and the baseline generated.
- Both texts are registered for the length check in a small module like `web/src/copy/logoRefusals.ts`, with count 65 for `photoLimit`, and `web/src/copy/refusalKeys.json` is unchanged.
- No screen imports the module, and the front exclusion check passes with this part's own file or files under `web/scripts/docs/front-exclude/`.

## Out of scope

- The photo form, upload, the Product page section, the list thumbnail and sharing.
- Any change to the server, to the values in `photoLimits.json` or to `refusalKeys.json`.
- Applying the 65-photo limit.
- Editing, cropping by the seller, or choosing a frame.
- Judging the "under a minute" target and the look on a real phone, which wait for the form.

## Decisions

- Quality has a minimum, and below it the photo gets smaller; the design sets the value.
  - Reason: the photo is sent to a Customer, so a smaller clean picture is better than a large blotchy one.
- The thumbnail follows the same quality-then-dimensions rule and may end under 256 px, still square.
  - Reason: it has its own byte limit, and refusing the image because of its thumbnail would not serve the job.
- If nothing fits even at the smallest possible size, the result is the typed refusal.
  - Reason: the search must end, and an over-limit result is never allowed.
- A moving image is taken as one still frame, the browser's default, with no message.
  - Reason: refusing it would block a usable photo, and a frame picker adds scope without value.
- A failure after the image opens gives the same refusal and text as an unreadable file.
  - Reason: the text fits both cases, and the seller's way out is the same, to choose another image.
- The front exclusion is this part's own file under `web/scripts/docs/front-exclude/`, not an edit to `front-exclude.json`.
  - Reason: the owner's rule D-62e6dc23, which the request cites, allows exactly that form.

## Risks

Tests replace decoding and encoding, so they do not prove orientation, the white background or visual quality in a real browser. These are checked by eye on a real phone once the form exists.

The quality minimum, the moving-image rule and the refusal after opening have not been compared with an approved drawing. The part that adds the form makes that comparison, and any visible departure goes to the owner.

A closing keyword for GH-2303 would close the parent early, so none is used.

## Screens

none

## Slices

### reduce-product-photo

#### Acceptance criteria

- `web/src/photo/reducePhoto.ts` returns a photo and a thumbnail within every limit, measured in bytes, or the typed refusal, for every image case listed above.
- The two refusal texts exist in `en` and `en-XA` and pass the length and baseline checks.
- A front test checks the values of `photoLimits.json`.
- No screen imports the module, and the front exclusion check passes.

#### Risks

- none