---
name: bangla-product-short-script
description: Write or improve the Bangla (bn-BD) voiceover script, on-screen text and post caption for a Super Fresh product short. Use when filling the script, tagline_bn or pack_bn columns of products/products.csv, when a video runs too long, or when asked for a TikTok/Reels/Shorts caption for a product video.
---

# Bangla product-short script

Super Fresh USA is a Queens, NY wholesale distributor of South Asian groceries.
The viewers are Bangladeshi shop owners and families in the US. The videos are
vertical shorts read by the Bangladeshi Bangla voice `bn-BD-NabanitaNeural`,
built by `scripts/run_batch.py` from `products/products.csv` and `brand/brand.toml`.

This skill writes the words. For how the video moves, see the
`super-fresh-motion` skill.

## Where the words go

| Column / setting | What it is | Shown or spoken |
| --- | --- | --- |
| `name_bn` | Product name in Bangla script | Spoken first, and shown big on screen |
| `tagline_bn` | One or two short sentences on why it is good | Spoken |
| `pack_bn` | Pack size and case count | Spoken, and shown in the pink pill |
| `script` | Optional full script for this row; replaces the template | Spoken |
| `[cta] bn` in `brand/brand.toml` | Call to action with the phone number | Spoken last, same for every product |

Without a `script`, the voiceover is
`{name_bn}। {tagline_bn} {pack_bn} {cta}`. Only write a `script` when the
template reads badly for that product; keep the CTA at the end, word for word,
with `{phone_spoken_bn}` (the phone is spoken digit by digit in Bangla).

## Rules

1. **Bangladeshi Bangla, everyday words.** Write the way a Dhaka or Sylhet shopper
   talks: চাল not তণ্ডুল, পোলাও, খিচুড়ি, পায়েস, বিরিয়ানি, দেশি. English loanwords that
   people actually say are fine in Bangla script (প্রিমিয়াম, ব্রাউন, কার্টন, হোয়াটসঅ্যাপ).
   Do not write Latin letters in a Bangla script; the voice spells them out.
2. **Bangla digits and units.** ২০ পাউন্ড, ৪টি ব্যাগ. Write numbers as Bangla numerals
   so the voice reads them in Bangla, and use পাউন্ড / আউন্স / কেজি / লিটার as on the pack.
3. **Hook in the first two seconds.** The product name already opens the video. Make
   the first tagline sentence the reason to keep watching: the taste, the dish it is
   for, or what makes it different (দেশি স্বাদ, লম্বা দানা, খাঁটি সরিষার তেল).
   Lead with the dish and the feeling, not with adjectives.
4. **One idea per sentence, sentences short.** End each with `।`. The subtitles
   break on sentences, and a long sentence becomes an unreadable caption.
5. **Specific over vague.** "বিরিয়ানি আর পোলাওয়ের জন্য" beats "সব রান্নার জন্য".
   Name the dish, the grain, the origin, the pack size.
6. **Only claims we can back up.** No "১ নম্বর", "সবচেয়ে সস্তা", "গ্যারান্টি", and no
   health or cure claims (রোগ সারায়, ডায়াবেটিস, ওজন কমায়). Ad platforms reject them,
   and a wholesaler's reputation rides on them. "আঁশে ভরপুর" for brown rice is fine;
   medical benefits are not. No fake urgency ("আজই শেষ!") unless an offer really ends.
7. **No ALL CAPS, no stacked punctuation, no emojis** in spoken text. One `!` at most.
8. **Write for wholesale.** The CTA already says পাইকারি দামে; the tagline may mention
   what a shop owner cares about (cases, steady supply, customers ask for it), but keep
   the taste and dish first: shoppers watch too.

## Length

The voice reads about **2.15 words a second** (measured on bn-BD-NabanitaNeural with
six current rows: 39 to 43 words took 18.2 to 19.6 s). The shared CTA alone is about
17 words, so roughly 8 s.

| Target video | Main scene | Words before the CTA |
| --- | --- | --- |
| 15 s | about 12 s plus 3 s end card | 9 or fewer (name + one short line) |
| 20 to 25 s (default) | 17 to 22 s | about 20 to 30 |
| 30 s | 27 s | about 40 |

Shots shorter than 1.5 s read as a flash, and a line on screen needs about
0.5 s plus one second per three words to be read. Check every row with:

```shell
python3 .claude/skills/bangla-product-short-script/scripts/script_fit.py           # every row
python3 .claude/skills/bangla-product-short-script/scripts/script_fit.py --only super-fresh-kalijeera-10 --max-seconds 20
```

It builds each row's Bangla script the same way the pipeline does, estimates its
spoken length, and flags Latin digits or letters, very long sentences, and risky
claims. It exits 4 when a script is over `--max-seconds` and says how many words to
cut. Cut words from the tagline, never from the CTA.

## Workflow

1. Read the row (name, category, pack) and look at its photo in `products/images/`.
2. Write `name_bn` if missing: brand + kind + product, in Bangla script
   (সুপার ফ্রেশ সুগন্ধি কালিজিরা চাল).
3. Write `tagline_bn` (and the English `tagline`): hook sentence first, then one
   sentence on the dish or use. Keep the English and Bangla saying the same thing.
4. Write `pack_bn` from `pack`: প্রতি কার্টনে ১০ পাউন্ডের ৪টি ব্যাগ।
5. Run `script_fit.py`. Fix every warning, or say why it stays.
6. If asked for a post caption, write it as below.

Edit `products/products.csv` with a CSV-aware tool (Python's `csv` module), not by
hand-splitting lines: taglines contain commas and quotes.

## Post captions (TikTok, Reels, Shorts)

When asked for the text to post with a video:

- First line is the hook in Bangla, under 100 characters (TikTok shows about that
  much; Reels and Shorts cut earlier on small screens). Then a short English line
  for non-Bangla speakers.
- Then the order line: পাইকারি অর্ডার: (929) 438-1198 (কল / হোয়াটসঅ্যাপ) and superfreshusa.com.
- Three to five hashtags, mixing Bangla and English reach: #SuperFresh #বাংলাদেশিখাবার
  #BangladeshiGrocery #NYC #Queens, plus one for the product (#KalijeeraRice).
  Do not use other brands' or platforms' names as hashtags.
- Same claim rules as the script.

Give two or three caption options with different hooks (dish, taste memory of
home, wholesale value) so the owner can test them.

## Credits

The timing numbers (1.5 s shortest shot, reading speed, cut the script rather than
stretch the length) follow `video-beat-board` from
[alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills), and
the claim, punctuation and caption rules follow its `ad-creative` skill (both MIT
License, copyright 2025 Alireza Rezvani; see
[LICENSE-claude-skills.txt](LICENSE-claude-skills.txt)). The speaking rate was measured for this
voice; the rest is written for Super Fresh.
