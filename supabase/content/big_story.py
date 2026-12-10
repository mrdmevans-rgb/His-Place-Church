"""
The Big Story of the Bible: an eight-lesson, self-paced study for the library.

  python3 supabase/content/big_story.py > supabase/content/big_story.sql

The series is added as a draft. A pastor reviews it and publishes it from
Manage the library. Every passage opens in the NASB 1995.
"""
import json

SERIES_ID = 'b16b0000-0000-4000-8000-000000000001'

SERIES = dict(
    title='The Big Story of the Bible',
    book='Whole Bible',
    style='overview',
    description="The Bible is 66 books, but it tells one story: God creating, rescuing, and making all things new through Jesus. These eight self-paced lessons walk you from Genesis to Revelation so every passage you read has a place to land.",
    overview="""Go at your own pace. Each lesson takes about 30 to 45 minutes, and you can split it over a few days.

For each lesson:
1. Pray first. Ask God to open your eyes to His Word (Psalm 119:18).
2. Read the passages listed at the top. The links open in the NASB 1995.
3. Read the summary, then work through the questions. Each "Find it" note tells you where to look.
4. Write your answers in My study journal if you'd like to keep them.
5. Share a thought or a question in the discussion at the bottom of the lesson.

Keep The Bible at a glance open in another tab. It shows all eight parts of the story and where every book fits.

As you go, watch for one thing: how each part of the story points to Jesus. He said the Scriptures testify about Him (John 5:39).""",
    sort_order=5,
)

LESSONS = [
    dict(
        title='In the Beginning: Creation',
        scripture='Genesis 1-2',
        minutes=35,
        summary="The Bible's story starts with God, not with us. He spoke, and everything came to be, and He called it good. People were made in His image to know Him, reflect Him, and care for His world. Adam and Eve lived with God in the garden with nothing between them. This is the world the way God meant it to be, and the rest of the Bible tells how He brings it back.",
        observe=[
            'What phrase repeats at the end of the days of creation, and how is the sixth day different? (Find it: Genesis 1:10, 12, 18, 21, 25, and 31)',
            'What does God say when He makes people, and what job does He give them? (Find it: Genesis 1:26-28)',
            'What one command did God give Adam, and what was the warning? (Find it: Genesis 2:15-17)',
        ],
        understand=[
            'The New Testament tells us who was there at creation. Who was it? (Find it: John 1:1-3 and Colossians 1:16)',
            'God rested on the seventh day. Was He tired? (Find it: Genesis 2:2-3 and Isaiah 40:28)',
        ],
        search=[
            "Compare Genesis 1:1 with Revelation 21:1-5. How does the Bible's last chapter echo its first?",
            'What does David say about our place in creation? (Find it: Psalm 8:3-8)',
        ],
        apply=[
            'You were made on purpose, in the image of God. How should that change the way you see yourself and the people you\'ll see today?',
            'Thank God for one part of His creation you enjoy.',
            'God gave people the job of caring for His world. What has He put in your care right now: a home, a family, a job, your own body?',
        ],
    ),
    dict(
        title='What Went Wrong: The Fall',
        scripture='Genesis 3-11',
        minutes=40,
        summary="The serpent questioned God's word, and Adam and Eve chose to trust their own judgment over God's. Shame, hiding, blame, and death came into the world. Sin spread fast: Cain killed Abel, violence filled the earth, and God judged the world with the flood while saving Noah's family. At Babel, people tried to make a name for themselves. But even in the first judgment, God made a promise. A descendant of the woman would crush the serpent (3:15).",
        observe=[
            "What were the serpent's first words, and what did Eve add to God's command when she answered? (Find it: Genesis 3:1-3, compared with 2:16-17)",
            'What did Adam and Eve do after they sinned, and whom did each of them blame? (Find it: Genesis 3:7-13)',
            'What did God do for them before He sent them out of the garden? (Find it: Genesis 3:21)',
        ],
        understand=[
            'Genesis 3:15 is often called the first announcement of the gospel. How does the New Testament show Jesus defeating the devil? (Find it: Hebrews 2:14 and 1 John 3:8)',
            'Trace how quickly sin spread. What do you see from Genesis 4:8 to Genesis 6:5?',
        ],
        search=[
            'How does Paul connect Adam and Jesus? (Find it: Romans 5:12-19)',
            'Jesus was tempted too. How did He answer differently than Adam and Eve did? (Find it: Matthew 4:1-11)',
        ],
        apply=[
            'The first temptation began with "Indeed, has God said?" Where are you tempted to doubt what God has said?',
            'Adam and Eve hid. God came looking for them and asked, "Where are you?" (3:9). Is there something you\'ve been hiding from Him?',
            "Thank God that He didn't leave us in our sin.",
        ],
    ),
    dict(
        title='A Promise to Abraham',
        scripture='Genesis 12; 15; 22; 50',
        minutes=40,
        summary="God chose one man, Abram, and promised to make him a great nation, give him a land, and bless all the families of the earth through him (12:1-3). Abram believed God, and God counted it to him as righteousness (15:6). The promise passed to Isaac, then to Jacob, whom God renamed Israel. Jacob's twelve sons became the twelve tribes. Joseph was sold into slavery by his brothers, but God used it to save many lives. By the end of Genesis, Jacob's family is living in Egypt, still waiting on God's promise.",
        observe=[
            'What did God promise Abram? (Find it: Genesis 12:1-3)',
            'God told Abram to count the stars. How did Abram respond, and what did God do? (Find it: Genesis 15:5-6)',
            'What did Joseph tell his brothers about what they had done to him? (Find it: Genesis 50:19-21)',
        ],
        understand=[
            "Paul says the blessing promised to Abraham comes through one descendant. Who is it? (Find it: Galatians 3:8 and 3:16)",
            'When God tested Abraham with Isaac, what did Abraham believe God could do? (Find it: Genesis 22:1-14 and Hebrews 11:17-19)',
        ],
        search=[
            'Paul uses Abraham to show how anyone is made right with God. What does he say? (Find it: Romans 4:1-5 and 4:20-25)',
            'Read Matthew 1:1. Why do you think Matthew starts the New Testament this way?',
        ],
        apply=[
            "God's promises to Abraham took years, even generations, to unfold. What promise of God are you waiting on?",
            "Joseph saw God's hand in something that was meant for evil. Where might God be at work in a hard part of your story?",
            'God planned to bless all the families of the earth through Abraham\'s family. Who could you be a blessing to this week?',
        ],
    ),
    dict(
        title='Rescued: The Exodus and the Law',
        scripture='Exodus 3; 12; 14; 20',
        minutes=45,
        summary="Jacob's family grew into a nation and was forced into slavery in Egypt. God heard their cry and sent Moses. Through ten plagues, God showed that He alone is Lord. On the night of the Passover, the blood of a lamb protected every household that trusted God's word. God parted the Red Sea, gave His Law at Mount Sinai, and came to live among His people in the tabernacle. Even after the people doubted and wandered forty years, God kept them and brought the next generation to the edge of the Promised Land.",
        observe=[
            'What name did God give Moses at the burning bush? (Find it: Exodus 3:13-15)',
            "What were the people to do with the lamb's blood, and what did God promise? (Find it: Exodus 12:7 and 12:12-13)",
            'What does God say about Himself right before the Ten Commandments? (Find it: Exodus 20:1-3)',
        ],
        understand=[
            'The New Testament says Jesus is our Passover lamb. What does that mean? (Find it: 1 Corinthians 5:7 and John 1:29)',
            'Why did Israel wander in the wilderness forty years? (Find it: Numbers 14:26-35 and Hebrews 3:16-19)',
        ],
        search=[
            'Compare John 8:58 with Exodus 3:14. What was Jesus claiming?',
            'The tabernacle was where God lived among His people. What does John 1:14 say about Jesus? (The word translated "dwelt" pictures pitching a tent.)',
        ],
        apply=[
            'God rescued Israel before He gave them His commands. How does knowing that God saved you first change the way you think about obeying Him?',
            'What is something God has brought you out of? Take a minute to thank Him for it.',
            "Israel started grumbling soon after the Red Sea. Where are you tempted to forget what God has already done for you?",
        ],
    ),
    dict(
        title='Kings and Prophets',
        scripture='Joshua 1; 2 Samuel 7; 1 Kings 18; 2 Kings 17',
        minutes=45,
        summary="Joshua led Israel into the land. In the days of the judges, the people kept turning from God, and He kept rescuing them. Then they asked for a king. Saul failed, but God chose David, a man after His own heart (1 Samuel 13:14), and promised that David's throne would last forever (2 Samuel 7). Solomon built the temple, but his heart turned away, and after him the kingdom split in two. Through prophets like Elijah, Isaiah, and Jeremiah, God warned His people again and again. The northern kingdom of Israel fell to Assyria, and later Judah fell to Babylon.",
        observe=[
            'What did God tell Joshua to do with the Book of the Law, and what did He promise? (Find it: Joshua 1:7-9)',
            "What did God promise David about his house and his throne? (Find it: 2 Samuel 7:12-16)",
            'What question did Elijah ask the people on Mount Carmel? (Find it: 1 Kings 18:21)',
        ],
        understand=[
            'Why did the northern kingdom fall? (Find it: 2 Kings 17:7-18)',
            'Who is the Son of David who will reign forever? (Find it: Luke 1:31-33)',
        ],
        search=[
            'Isaiah wrote centuries before Jesus was born. What do you see about the Messiah in Isaiah 9:6-7 and Isaiah 53:3-6?',
            "Even as judgment was coming, God promised a new covenant. What's new about it? (Find it: Jeremiah 31:31-34 and Hebrews 8:6-13)",
        ],
        apply=[
            'Elijah asked, "How long will you hesitate between two opinions?" Where are you holding back from following God all the way?',
            "The kings who pleased God tore down idols. What's competing with God for first place in your life?",
            'God kept sending prophets because He is patient. Who has God used to call you back to Him?',
        ],
    ),
    dict(
        title='Exile and Return',
        scripture='Jeremiah 29; Daniel 1; Ezra 1; Nehemiah 8',
        minutes=40,
        summary="Babylon destroyed Jerusalem and the temple and carried the people away. It looked like the end, but God was still at work. Daniel and his friends stayed faithful in a foreign land. After seventy years, as Jeremiah had said (Jeremiah 29:10), Cyrus king of Persia let the exiles go home. They rebuilt the temple and the walls of Jerusalem, and Ezra read God's Law to the people. Still, the promised King hadn't come. The Old Testament closes with Malachi promising a messenger to prepare the way, and then about four hundred years of waiting.",
        observe=[
            'What did God tell the exiles to do while they lived in Babylon, and what did He promise? (Find it: Jeremiah 29:4-7 and 29:10-11)',
            "What did Daniel decide about the king's food? (Find it: Daniel 1:8)",
            'How did the people respond when Ezra read the Law? (Find it: Nehemiah 8:1-12)',
        ],
        understand=[
            "Who stirred up Cyrus's spirit to let the people go, and what had Isaiah said about Cyrus long before? (Find it: Ezra 1:1-4 and Isaiah 44:28)",
            'Who is the messenger Malachi promised? (Find it: Malachi 3:1 and Matthew 11:10)',
        ],
        search=[
            'Daniel saw a kingdom that would never be destroyed. Read Daniel 2:44 and 7:13-14, then Mark 14:61-62. What did Jesus say about Himself?',
            'Read Psalm 137 and Psalm 126. How do they show the sorrow of exile and the joy of coming home?',
        ],
        apply=[
            'The exiles were told to seek the welfare of the city where they lived. How could you seek the good of your town this week?',
            "Daniel made up his mind ahead of time. What's one decision you need to settle before temptation comes?",
            'Four hundred years is a long time to wait. What helps you keep trusting God while you wait on Him?',
        ],
    ),
    dict(
        title='The King Has Come: Jesus',
        scripture='John 1; Luke 2; Mark 15-16',
        minutes=45,
        summary="Every promise in the Old Testament comes together in Jesus. He is the descendant of the woman, the son of Abraham, the Passover Lamb, and the Son of David. The eternal Word became flesh, was born in Bethlehem, and lived the perfect life we never could. He taught, healed, forgave sins, and announced the kingdom of God. Then He died on the cross for our sins, was buried, and rose again on the third day (1 Corinthians 15:3-4). He appeared to His followers and returned to the Father.",
        observe=[
            'What does John say about who the Word is and what He did? (Find it: John 1:1-3 and 1:14)',
            'What did the angel tell the shepherds? (Find it: Luke 2:10-11)',
            'What did the women find at the tomb, and what were they told? (Find it: Mark 16:1-7)',
        ],
        understand=[
            'After He rose, what did Jesus explain to His followers from the Old Testament? (Find it: Luke 24:25-27 and 24:44-47)',
            'What happened to the veil of the temple when Jesus died, and what does it mean for us? (Find it: Mark 15:37-38 and Hebrews 10:19-22)',
        ],
        search=[
            'Compare Isaiah 53:4-6 with 1 Peter 2:24. What did Jesus carry for us?',
            'Paul lists what is of first importance in the gospel. What are the main facts? (Find it: 1 Corinthians 15:1-8)',
        ],
        apply=[
            'Looking back over Lessons 1 to 6, which promise fulfilled in Jesus means the most to you, and why?',
            'Jesus said the Scriptures testify about Him (John 5:39). The next time you read the Old Testament, what could you look for?',
            'If someone asked you what the gospel is, how would you say it in two or three sentences?',
        ],
    ),
    dict(
        title='The Church and the End of the Story',
        scripture='Acts 1-2; Ephesians 2; Revelation 21-22',
        minutes=45,
        summary="Before He ascended, Jesus promised the Holy Spirit and sent His followers to be His witnesses to the remotest part of the earth (Acts 1:8). At Pentecost the Spirit came, Peter preached, and about three thousand people believed. The church spread from Jerusalem all the way to Rome. The letters teach believers how to live as God's family until Jesus comes back. Revelation shows how the story ends: Jesus returns, evil is judged, and God makes all things new. The garden of Genesis becomes a city where God lives with His people forever.",
        observe=[
            'What did Jesus promise and command right before He ascended, and what did the angels say? (Find it: Acts 1:8-11)',
            'What did the first believers devote themselves to? (Find it: Acts 2:42-47)',
            'What will be gone in the new heaven and new earth? (Find it: Revelation 21:3-5)',
        ],
        understand=[
            'According to Paul, how are we saved, and what were we saved for? (Find it: Ephesians 2:8-10)',
            'What from the garden of Eden shows up again at the end of the Bible? (Find it: Genesis 2:9-10 and Revelation 22:1-3)',
        ],
        search=[
            "How does Peter's sermon at Pentecost connect to Joel's promise? (Find it: Acts 2:14-21 and Joel 2:28-32)",
            'How does God keep His promise to bless all the families of the earth? (Find it: Genesis 12:3, Galatians 3:8, and Revelation 7:9-10)',
        ],
        apply=[
            "We're living in the part of the story between Acts 2 and Revelation 21. What part has God given you to play right now?",
            'Acts 2:42 names four things the first believers devoted themselves to. Which one do you most need to grow in?',
            'Read Revelation 21:4 again. How does knowing the end of the story give you hope today?',
        ],
    ),
]


def q(s):
    return "'" + s.replace("'", "''") + "'"


def j(v):
    return q(json.dumps(v, ensure_ascii=False)) + '::jsonb'


out = ['-- The Big Story of the Bible. Built by supabase/content/big_story.py. Safe to run again.', 'begin;']
s = SERIES
out.append(
    "insert into public.study_series (id, title, book, style, description, overview, status, sort_order) values "
    f"({q(SERIES_ID)}, {q(s['title'])}, {q(s['book'])}, {q(s['style'])}, {q(s['description'])}, {q(s['overview'])}, 'draft', {s['sort_order']}) "
    "on conflict (id) do update set title = excluded.title, book = excluded.book, style = excluded.style, description = excluded.description, overview = excluded.overview, sort_order = excluded.sort_order;"
)
for i, l in enumerate(LESSONS, 1):
    lid = f'b16b0000-0000-4000-8000-0000000001{i:02d}'
    out.append(
        "insert into public.study_lessons (id, series_id, position, title, scripture, minutes, summary, observe, understand, search, apply) values "
        f"({q(lid)}, {q(SERIES_ID)}, {i}, {q(l['title'])}, {q(l['scripture'])}, {l['minutes']}, {q(l['summary'])}, {j(l['observe'])}, {j(l['understand'])}, {j(l['search'])}, {j(l['apply'])}) "
        "on conflict (id) do update set position = excluded.position, title = excluded.title, scripture = excluded.scripture, minutes = excluded.minutes, summary = excluded.summary, observe = excluded.observe, understand = excluded.understand, search = excluded.search, apply = excluded.apply;"
    )
out.append('commit;')
print('\n'.join(out))
