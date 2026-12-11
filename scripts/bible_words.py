"""
Bible Words: commonly misunderstood words, with the Hebrew or Greek behind them.

  python3 -I scripts/bible_words.py STRONGS_DIR GNT_DIR HB_DIR NASB_JSON

Writes src/portal/member/bibleWords.js after checking every card:
  * each Strong's number exists, and its Greek or Hebrew is taken from the Strong's dictionary
    (openscriptures/strongs, CC-BY-SA), so nothing is typed by hand;
  * each verse tagged with a Strong's number really has that word in the original text
    (Greek: morphgnt/sblgnt lemmas; Hebrew: openscriptures/morphhb, CC-BY 4.0);
  * each verse's NASB 1995 text has the English word the card points to;
  * every quote in curly double quotes matches the NASB 1995 text of one of the card's verses;
  * no dashes and no symbols.
NASB_JSON maps a reference to its NASB 1995 text (fetched from Bible Gateway by the check script).
"""
import json, re, sys, unicodedata

GROUPS = [
    ('love', 'Love'),
    ('god', 'Words about God'),
    ('saved', 'Words about salvation'),
    ('us', 'Words about us'),
    ('living', 'Words for everyday faith'),
    ('church', 'Words about the church'),
]

# Each card: id, word, group, also (other English words for search),
# orig: (strongs, transliteration, say it),
# usual: what people often think, meant: what it meant (paragraphs split by blank lines),
# verses: (reference, strongs in that verse or None, English word in the NASB 1995), why.
W = []
def card(**k): W.append(k)

card(id='agape', word='Love (agape)', group='love', also=['love', 'loved', 'charity'],
     orig=[('G26', 'agape', 'ah GAH pay'), ('G25', 'agapao', 'ah gah PAH oh')],
     usual="A warm feeling. Something you fall into, and can fall out of.",
     meant="""Agape is the New Testament's main word for love, and the writers filled it with meaning by pointing to the cross. This love is measured by what it gives, not by how it feels. It chooses the good of the other person, even when it costs something and even when that person doesn't deserve it.

Here's an honest note. You'll sometimes hear that agape always means God's perfect love. Context decides. John 3:19 uses the same verb for people who “loved the darkness rather than the Light,” and 2 Timothy 4:10 uses it for Demas, who left Paul because he “loved this present world.” The word tells you a heart is set on something. The rest of the Bible shows you what's worth setting it on.""",
     verses=[('1 John 4:9-10', 'G26', 'love'), ('Romans 5:8', 'G26', 'love'), ('John 3:19', 'G25', 'loved'), ('2 Timothy 4:10', 'G25', 'loved')],
     why="When the Bible tells you to love your neighbor, or even your enemy, it isn't asking you to feel a certain way first. It's asking you to act for their good, the way God acted for yours.")

card(id='phileo', word='Love (phileo)', group='love', also=['love', 'friend', 'friends', 'brotherly love', 'affection', 'storge', 'eros'],
     orig=[('G5368', 'phileo', 'fih LEH oh'), ('G5384', 'philos', 'FEE loss')],
     usual="A lesser, second class love. Agape is the real thing, and phileo is just friendship.",
     meant="""Phileo is the warm love of close friends and family, the love of people who enjoy each other. It's related to philos, the Greek word for friend, and to the name Philadelphia, the city of brotherly love.

It isn't second class. John 5:20 says the Father loves the Son with phileo, and John 3:35 says the same thing with agape. When Lazarus was sick, his sisters sent word to Jesus, “Lord, behold, he whom You love is sick,” and they used phileo.

In John 21, Jesus asks Peter twice with agape and the third time with phileo, and Peter answers with phileo every time. Good Bible teachers disagree about whether that switch carries a special meaning, since John uses both words for the same love in other places. Either way, the heart of the moment is clear. Peter had denied Jesus three times, and Jesus restored him three times.

What about eros and storge? You may have heard there are four Greek words for love. Eros, romantic love, never appears in the New Testament. Storge, family affection, only shows up inside longer words, like the one Paul uses in Romans 12:10 when he says “be devoted to one another in brotherly love.”""",
     verses=[('John 5:20', 'G5368', 'loves'), ('John 3:35', 'G25', 'loves'), ('John 11:3', 'G5368', 'love'), ('John 15:15', 'G5384', 'friends'), ('John 21:15-17', 'G5368', 'love'), ('Romans 12:10', 'G5387', 'devoted')],
     why="God doesn't just put up with you. Jesus calls His followers friends. There's real warmth and delight in His love, and He wants that same warmth among His people.")

card(id='hesed', word='Lovingkindness (hesed)', group='love', also=['lovingkindness', 'steadfast love', 'mercy', 'kindness', 'faithful love', 'loyalty'],
     orig=[('H2617', 'hesed', 'KHEH sed')],
     usual="Being nice. A soft, old fashioned word for kindness.",
     meant="""Hesed is one of the richest words in the Old Testament, and English doesn't have one word big enough for it. Translations try lovingkindness, steadfast love, mercy, faithful love, and loyalty. It's love that keeps its promises. It's what a covenant partner shows by staying faithful, even after the other side has failed.

People can show hesed too. Boaz praised Ruth for her hesed, her loyalty to Naomi's family. But the Bible keeps coming back to God's hesed. When God described Himself to Moses, He said He's “abounding in lovingkindness and truth.”""",
     verses=[('Lamentations 3:22', 'H2617', 'lovingkindnesses'), ('Psalm 136:1', 'H2617', 'lovingkindness'), ('Ruth 3:10', 'H2617', 'kindness'), ('Exodus 34:6', 'H2617', 'lovingkindness')],
     why="When you've let God down, His love isn't up for review. Hesed means He stays committed to the people He's made His own.")

card(id='lord', word='LORD (in small capitals)', group='god', also=['Yahweh', 'Jehovah', 'Lord', 'Adonai', 'GOD', 'I AM', 'name'],
     orig=[('H3068', 'Yahweh', 'YAH weh'), ('H136', 'Adonai', 'ah doe NYE')],
     usual="Just a title, like sir or master. LORD and Lord mean the same thing.",
     meant="""When your NASB prints LORD in small capital letters, the Hebrew has God's personal name. It's four Hebrew letters, often written YHWH in English. It's usually pronounced Yahweh, though nobody knows for sure how it was first said. God gave Moses this name at the burning bush, and it's tied to His words “I AM WHO I AM.”

Out of reverence, Jewish readers stopped saying the name out loud and said Adonai, which means Lord, instead. Many English Bibles kept that custom by printing LORD in capitals. When you see Lord in regular letters, it usually translates Adonai. When you see Lord GOD, the Hebrew says Adonai YHWH.""",
     verses=[('Exodus 3:14-15', 'H3068', 'LORD'), ('Exodus 6:2-3', 'H3068', 'LORD'), ('Genesis 15:2', 'H136', 'Lord'), ('Psalm 23:1', 'H3068', 'LORD'), ('John 8:58-59', 'G1510', 'I am')],
     why="God isn't a nameless force. He told His people His name so they could know Him and call on Him. When Jesus said, “before Abraham was born, I am,” the crowd picked up stones to throw at Him.")

card(id='glory', word='Glory', group='god', also=['glorify', 'glorified', 'honor', 'kabod', 'doxa'],
     orig=[('H3519', 'kabod', 'kah VODE'), ('G1391', 'doxa', 'DOX ah')],
     usual="Bright, shiny light, or being famous.",
     meant="""The Hebrew word comes from a root that means heavy. A person's kabod was their weight: their worth, honor, and importance. God's glory is the weight of who He is, put on display.

When Moses asked, “I pray You, show me Your glory!” God answered that He'd make all His goodness pass before him and proclaim His name. The New Testament word, doxa, carries that same idea. John says that in Jesus, “we saw His glory.”""",
     verses=[('Exodus 33:18-19', 'H3519', 'glory'), ('Psalm 19:1', 'H3519', 'glory'), ('John 1:14', 'G1391', 'glory'), ('2 Corinthians 4:6', 'G1391', 'glory')],
     why="To glorify God is to treat Him as weighty, to give Him the place He really deserves. Anything we make heavier than God in our lives becomes an idol.")

card(id='holy', word='Holy', group='god', also=['holiness', 'set apart', 'sacred'],
     orig=[('H6918', 'qadosh', 'kah DOSH'), ('G40', 'hagios', 'HAH gee oss')],
     usual="Extra religious, stuffy, or thinking you're better than other people.",
     meant="""Holy means set apart. It describes something that's different and belongs to God. God is holy because He's completely unlike anything else: perfect, pure, and in a category all His own. In Isaiah's vision the seraphim call out, “Holy, Holy, Holy, is the LORD of hosts.”

Things and people become holy when they're set apart for God. That's why the Bible can call a day, a place, a nation, and you holy.""",
     verses=[('Isaiah 6:3', 'H6918', 'Holy'), ('Leviticus 19:2', 'H6918', 'holy'), ('1 Peter 1:15-16', 'G40', 'holy')],
     why="Being holy isn't about acting superior. It means you belong to God, and over time your life starts to look different because of whose you are.")

card(id='fear', word='Fear of the Lord', group='god', also=['fear', 'reverence', 'awe', 'afraid'],
     orig=[('H3374', 'yirah', 'yir AH')],
     usual="Being scared that God is going to hurt you.",
     meant="""The fear of the Lord is deep reverence and awe that takes God seriously. It's the right response to someone so great and so holy, and it leads to worship, obedience, and wisdom.

Exodus 20:20 shows the difference. Moses tells the terrified people, “Do not be afraid,” and in the same breath says God has come “in order that the fear of Him may remain with you, so that you may not sin.” There's a fear that runs away from God, and a fear that runs to Him.""",
     verses=[('Proverbs 1:7', 'H3374', 'fear'), ('Exodus 20:20', 'H3374', 'fear'), ('Psalm 103:11', 'H3373', 'fear')],
     why="Taking God seriously is where wisdom starts. And the people who fear Him are the ones His lovingkindness rests on.")

card(id='wrath', word='Wrath', group='god', also=['anger', 'angry', 'judgment'],
     orig=[('G3709', 'orge', 'or GAY')],
     usual="God losing His temper, like a person who snaps.",
     meant="""God's wrath isn't a mood swing or a fit of rage. It's His settled, just opposition to everything evil, because He loves what is good. A judge who didn't care about evil wouldn't be a good judge.

The Bible is honest that we all deserved that wrath. That's what makes the gospel such good news. Paul says Jesus “rescues us from the wrath to come.”""",
     verses=[('Romans 1:18', 'G3709', 'wrath'), ('John 3:36', 'G3709', 'wrath'), ('1 Thessalonians 1:10', 'G3709', 'wrath')],
     why="Without God's wrath, the cross makes no sense. With it, the cross shows how far God went to save you. See Atonement and propitiation.")

card(id='spirit', word='Spirit', group='god', also=['Holy Spirit', 'wind', 'breath', 'ruach', 'pneuma'],
     orig=[('H7307', 'ruach', 'ROO akh'), ('G4151', 'pneuma', 'PNEW mah')],
     usual="Something spooky or ghostly.",
     meant="""In both Hebrew and Greek, the word for spirit also means wind and breath. Translators decide from the context which English word to use.

Jesus played on this with Nicodemus: “The wind blows where it wishes,” He said, and “so is everyone who is born of the Spirit.” In Greek, wind and Spirit there are the same word. In Ezekiel 37, breath, wind, and God's Spirit bring a valley of dry bones back to life, and the Hebrew uses ruach for all three.""",
     verses=[('John 3:8', 'G4151', 'wind'), ('Ezekiel 37:9-14', 'H7307', 'Spirit'), ('Genesis 1:2', 'H7307', 'Spirit')],
     why="The Holy Spirit is as real and as close as the air you breathe. He's God's own life, breathed into you.")

card(id='grace', word='Grace', group='saved', also=['gracious', 'favor', 'gift'],
     orig=[('G5485', 'charis', 'KAR ees')],
     usual="Good manners, a prayer before meals, or a second chance.",
     meant="""Charis means favor that's freely given. It's a gift that comes from the giver's generosity, not from the worth of the one who receives it. That's why Paul says salvation is by grace and “not as a result of works.” If you could earn it, it wouldn't be grace.

Grace keeps working after you're saved, too. When Paul begged God to take away his thorn in the flesh, God told him, “My grace is sufficient for you, for power is perfected in weakness.” Grace is God's strength in you, not just His pardon over you.""",
     verses=[('Ephesians 2:8-9', 'G5485', 'grace'), ('Romans 3:24', 'G5485', 'grace'), ('2 Corinthians 12:9', 'G5485', 'grace')],
     why="You can stop trying to earn God's acceptance. And on the days you have nothing left, His grace is enough.")

card(id='mercy', word='Mercy', group='saved', also=['compassion', 'merciful', 'pity'],
     orig=[('G1656', 'eleos', 'EL eh oss'), ('H7356', 'rachamim', 'rah khah MEEM')],
     usual="Mercy and grace are the same thing.",
     meant="""They're close, but they're not the same. Grace gives you good you don't deserve. Mercy holds back the punishment you do deserve, and it moves toward people who are hurting. Two blind men on the road out of Jericho cried out, “Lord, have mercy on us, Son of David!”

One Hebrew word for God's compassion, rachamim, comes from the same root as the word for womb. It's the tender, protective love of a mother for her child.""",
     verses=[('Ephesians 2:4', 'G1656', 'mercy'), ('Matthew 20:30', 'G1653', 'mercy'), ('Psalm 25:6', 'H7356', 'compassion')],
     why="When you cry out for mercy, you aren't asking God to act against His nature. Compassion is who He is.")

card(id='faith', word='Faith and believe', group='saved', also=['faith', 'believe', 'believes', 'trust', 'faithful'],
     orig=[('G4102', 'pistis', 'PIS tis'), ('G4100', 'pisteuo', 'pist YOO oh')],
     usual="Believing something without any evidence, or just agreeing that the facts about Jesus are true.",
     meant="""In Greek, faith and believe come from the same family of words. English splits them, but the Bible doesn't. So believing in Jesus and putting your faith in Jesus mean the same thing: trusting Him, relying on Him, leaning your whole weight on Him.

That's why James can say, “the demons also believe, and shudder.” They agree with the facts about God, but they don't trust Him. Biblical faith also isn't a leap in the dark. It rests on what God has said and done.""",
     verses=[('John 3:16', 'G4100', 'believes'), ('Ephesians 2:8', 'G4102', 'faith'), ('James 2:19', 'G4100', 'believe'), ('Hebrews 11:1', 'G4102', 'faith')],
     why="Faith isn't a feeling you have to work up. It's where you put your trust. Small faith in a great Savior still saves.")

card(id='repent', word='Repent', group='saved', also=['repentance', 'turn', 'return', 'sorry'],
     orig=[('G3340', 'metanoeo', 'meh tah noh EH oh'), ('G3341', 'metanoia', 'meh TAH noy ah'), ('H7725', 'shuv', 'SHOOV')],
     usual="Feeling really sorry, or crying at the altar.",
     meant="""The Greek word means a change of mind. The Hebrew word, shuv, means to turn around or return. Put together, repentance is a change in how you see sin and God that turns your whole life around.

Paul draws a careful line: “the sorrow that is according to the will of God produces a repentance.” Sorrow can lead to repentance, but it isn't the same thing. You can feel terrible and never turn. You can also turn with very few tears.""",
     verses=[('Acts 3:19', 'G3340', 'repent'), ('2 Corinthians 7:10', 'G3341', 'repentance'), ('Ezekiel 18:30', 'H7725', 'Repent')],
     why="Repentance isn't punishing yourself until you feel bad enough. It's turning toward a God who's ready to forgive. And believers keep turning back to Him, all their lives.")

card(id='righteous', word='Righteous and justify', group='saved', also=['righteousness', 'just', 'justified', 'justification', 'justifier'],
     orig=[('G1342', 'dikaios', 'DIK eye oss'), ('G1343', 'dikaiosune', 'dik eye oh SOO nay'), ('G1344', 'dikaioo', 'dik eye OH oh')],
     usual="Righteous means better than other people. Justify means making excuses.",
     meant="""English uses two families of words here, righteous and just. Greek uses one. To be righteous is to be in the right, the way a judge would rule it. To justify is to declare someone in the right.

That's how Paul can say God is both “just and the justifier of the one who has faith in Jesus.” God doesn't pretend sin away. Jesus took our sin, and we receive His right standing as a gift.""",
     verses=[('Romans 3:26', 'G1342', 'just'), ('Romans 5:1', 'G1344', 'justified'), ('Philippians 3:9', 'G1343', 'righteousness'), ('2 Corinthians 5:21', 'G1343', 'righteousness')],
     why="Your standing with God doesn't rise and fall with your best or worst day. It rests on what Jesus did.")

card(id='saint', word='Saint and sanctify', group='saved', also=['saints', 'sanctified', 'sanctification'],
     orig=[('G40', 'hagios', 'HAH gee oss'), ('G37', 'hagiazo', 'hah gee AD zo')],
     usual="Saints are super Christians, usually famous ones from long ago.",
     meant="""Saint simply means holy one, someone set apart for God. In the New Testament every believer is a saint. Paul wrote to the church in Corinth as “saints by calling,” and that church had plenty of problems.

Sanctify comes from the same Greek root. God sets you apart once for all when you trust Christ, and then He keeps shaping you to look more like Jesus for the rest of your life.""",
     verses=[('1 Corinthians 1:2', 'G40', 'saints'), ('Hebrews 10:10', 'G37', 'sanctified'), ('1 Thessalonians 5:23', 'G37', 'sanctify')],
     why="If you belong to Jesus, you're already a saint. Now you get to grow into what God has already called you.")

card(id='redeem', word='Redeem', group='saved', also=['redeemed', 'redemption', 'redeemer', 'kinsman'],
     orig=[('H1350', 'gaal', 'gah AL'), ('G3084', 'lutroo', 'loo TRO oh'), ('G629', 'apolutrosis', 'ah po LOO tro sis')],
     usual="Making up for a mistake, or cashing in a coupon.",
     meant="""To redeem is to buy back, or to set free by paying a price. In the Old Testament, a close relative could act as a kinsman redeemer. He'd buy back family land, or buy the freedom of a relative who'd been sold because of debt. Boaz did this for Ruth and Naomi.

Peter says we were “not redeemed with perishable things like silver or gold,” but “with precious blood, as of a lamb unblemished and spotless, the blood of Christ.”""",
     verses=[('Ruth 4:4-6', 'H1350', 'redeem'), ('Leviticus 25:47-49', 'H1350', 'redeem'), ('1 Peter 1:18-19', 'G3084', 'redeemed'), ('Ephesians 1:7', 'G629', 'redemption')],
     why="You weren't just forgiven. You were bought back by Someone who made Himself your family. You belong to Him.")

card(id='atonement', word='Atonement and propitiation', group='saved', also=['atone', 'propitiation', 'mercy seat', 'sacrifice'],
     orig=[('H3722', 'kaphar', 'kah FAR'), ('G2435', 'hilasterion', 'hih las TAY ree on'), ('G2434', 'hilasmos', 'hih las MOSS')],
     usual="Atonement means making up for what I did. Propitiation is just a big church word nobody understands.",
     meant="""In the Old Testament, kaphar is the word behind atonement. On the Day of Atonement, the high priest sprinkled blood on the mercy seat, the lid of the ark, to make atonement for the people's sins. God said, “it is the blood by reason of the life that makes atonement.”

Propitiation means a sacrifice that satisfies God's justice and turns His wrath away. In Romans 3:25, Paul uses the same Greek word that Hebrews 9:5 uses for the mercy seat. And here's the stunning part. We don't provide the sacrifice. God does. John writes that God “loved us and sent His Son to be the propitiation for our sins.”""",
     verses=[('Leviticus 17:11', 'H3722', 'atonement'), ('Leviticus 16:15-16', 'H3722', 'atonement'), ('Romans 3:25', 'G2435', 'propitiation'), ('Hebrews 9:5', 'G2435', 'mercy seat'), ('1 John 4:10', 'G2434', 'propitiation')],
     why="You can't make up for your sin, and you don't have to. God provided the sacrifice Himself.")

card(id='gospel', word='Gospel', group='saved', also=['good news', 'preach'],
     orig=[('G2098', 'euangelion', 'yoo ang GEL ee on')],
     usual="A style of music, or a way of saying something is absolutely true.",
     meant="""Euangelion means good news. In the Roman world it was used for big public announcements, like news of a victory or a new ruler. It's news, not advice. It tells you something that has already happened.

Paul sums it up: “Christ died for our sins according to the Scriptures,” He was buried, and “He was raised on the third day according to the Scriptures.”""",
     verses=[('Mark 1:1', 'G2098', 'gospel'), ('1 Corinthians 15:1-4', 'G2098', 'gospel'), ('Romans 1:16', 'G2098', 'gospel')],
     why="The gospel isn't a list of things you do to get to God. It's the announcement of what God has done to get to you.")

card(id='sin', word='Sin', group='saved', also=['sins', 'sinned', 'sinner', 'transgression', 'miss the mark'],
     orig=[('H2398', 'chata', 'khah TAH'), ('G266', 'hamartia', 'hah mar TEE ah')],
     usual="Only the really bad stuff, or breaking a list of church rules.",
     meant="""Both the Hebrew and the Greek words carry the idea of missing the mark. Judges 20:16 describes 700 left handed soldiers who “could sling a stone at a hair and not miss.” That word miss is the Hebrew word for sin.

Sin isn't just big crimes. It's falling short of the target God made us for: loving Him with everything and loving others well. That's why Paul says “all have sinned and fall short of the glory of God.”""",
     verses=[('Judges 20:16', 'H2398', 'miss'), ('Romans 3:23', 'G264', 'sinned'), ('Psalm 51:4', 'H2398', 'sinned'), ('1 John 1:9', 'G266', 'sins')],
     why="Everyone misses the mark, so nobody gets to look down on anyone else. And anyone can be forgiven: “If we confess our sins, He is faithful and righteous to forgive us our sins.”")

card(id='heart', word='Heart', group='us', also=['hearts', 'mind', 'inner man'],
     orig=[('H3820', 'lev', 'LAVE'), ('G2588', 'kardia', 'kar DEE ah')],
     usual="Your emotions, as opposed to your head.",
     meant="""In the Bible, the heart is the center of the whole person. It's where you think, decide, and plan, not just where you feel. When Jesus knew what the scribes were thinking, He asked, “Why are you reasoning about these things in your hearts?”

So when the Bible says to watch over your heart, or to love God with all your heart, it means your thoughts, your choices, and your desires. It means the real you.""",
     verses=[('Proverbs 4:23', 'H3820', 'heart'), ('Mark 2:8', 'G2588', 'hearts'), ('Hebrews 4:12', 'G2588', 'heart')],
     why="Changing what you do starts with changing what you love and what you think. That's heart work, and God promises to do it in you.")

card(id='soul', word='Soul', group='us', also=['souls', 'life', 'living being', 'self'],
     orig=[('H5315', 'nephesh', 'NEH fesh'), ('G5590', 'psuche', 'psoo KHAY')],
     usual="A ghostly part inside you that's separate from your body.",
     meant="""In Hebrew, nephesh often means the whole living person: your life, your self, all of you. When God breathed into Adam, “man became a living being.” That's nephesh. Genesis 1 even uses it for animals, the “living creatures.”

So when Deuteronomy says to love the LORD “with all your soul,” it means with all that you are and all your life. The Bible does teach that a person lives on after the body dies, but soul usually points to the whole you, not just one part.""",
     verses=[('Genesis 2:7', 'H5315', 'being'), ('Genesis 1:24', 'H5315', 'creatures'), ('Deuteronomy 6:5', 'H5315', 'soul'), ('Mark 8:36', 'G5590', 'soul')],
     why="God cares about all of you: your body, your life, and your self. Loving Him with all your soul means holding nothing back.")

card(id='flesh', word='Flesh', group='us', also=['body', 'sinful nature', 'human nature'],
     orig=[('G4561', 'sarx', 'SARKS')],
     usual="Your body is bad, and physical things are unspiritual.",
     meant="""Sarx can simply mean the human body, or being human. “The Word became flesh,” John says, and there was nothing sinful about that.

But Paul often uses flesh for something else: our human nature apart from God, bent toward sin. When he says, “walk by the Spirit, and you will not carry out the desire of the flesh,” he isn't saying your body is evil. He's talking about the old pull away from God.""",
     verses=[('John 1:14', 'G4561', 'flesh'), ('Galatians 5:16-17', 'G4561', 'flesh')],
     why="Your body isn't the enemy. God made it, and Jesus took on a body of His own. The battle is with the old pull toward sin, and the Spirit gives you power to win it.")

card(id='world', word='World', group='us', also=['worldly', 'earth'],
     orig=[('G2889', 'kosmos', 'KOZ moss')],
     usual="The planet, or nature.",
     meant="""Kosmos can mean the created universe, the people in it, or the whole system of life that's organized without God. The context tells you which.

That's how John can write that “God so loved the world,” and also, “Do not love the world.” God loves the people of the world enough to send His Son. He calls us not to love the world's system of “the lust of the flesh and the lust of the eyes and the boastful pride of life.”""",
     verses=[('John 3:16', 'G2889', 'world'), ('1 John 2:15-16', 'G2889', 'world'), ('Acts 17:24', 'G2889', 'world')],
     why="You can love people deeply and still say no to the world's way of doing life. That's what Jesus did.")

card(id='meek', word='Meek and gentle', group='living', also=['meek', 'meekness', 'gentle', 'gentleness', 'humble'],
     orig=[('G4239', 'praus', 'prah OOS')],
     usual="Weak, timid, a doormat.",
     meant="""Older translations say meek, and the NASB usually says gentle. Neither one means weak. Outside the Bible, Greek writers could use this word for a tamed animal: all its strength still there, but under control.

Jesus called Himself “gentle and humble in heart,” and He also overturned the money changers' tables in the temple. Moses was called “very humble, more than any man who was on the face of the earth,” and he led a nation through the wilderness. This is strength that doesn't need to push people around.""",
     verses=[('Matthew 5:5', 'G4239', 'gentle'), ('Matthew 11:29', 'G4239', 'gentle'), ('Numbers 12:3', 'H6035', 'humble')],
     why="You don't have to win every argument or get the last word. God's strength in you can show up as gentleness.")

card(id='blessed', word='Blessed', group='living', also=['blessing', 'happy', 'lucky'],
     orig=[('G3107', 'makarios', 'mah KAR ee oss'), ('H835', 'ashre', 'ash RAY')],
     usual="Lucky, or having lots of nice things, the way people post about being blessed online.",
     meant="""Makarios describes a deep, God given well being. It's the flourishing life of someone God's favor rests on, whatever their circumstances.

That's how Jesus could say, “Blessed are those who mourn.” Mourning doesn't feel lucky. But people who bring their grief to God are in a good place, “for they shall be comforted.” Psalm 1 opens with the Hebrew version of the same idea: “How blessed is the man” whose “delight is in the law of the LORD.”""",
     verses=[('Matthew 5:3-4', 'G3107', 'Blessed'), ('Psalm 1:1-2', 'H835', 'blessed'), ('James 1:12', 'G3107', 'Blessed')],
     why="Blessing isn't measured by your bank account or your circumstances. It's measured by your nearness to God.")

card(id='perfect', word='Perfect', group='living', also=['mature', 'complete', 'maturity'],
     orig=[('G5046', 'teleios', 'TEL ay oss')],
     usual="Flawless. Never making a mistake.",
     meant="""Teleios means complete, mature, fully grown, reaching the goal something was made for. Hebrews uses it for grown up believers who can handle solid food: “solid food is for the mature.”

When Jesus says, “you are to be perfect, as your heavenly Father is perfect,” He's in the middle of teaching about loving your enemies. He's calling you to a whole, complete love like your Father's, not demanding that you never slip up.""",
     verses=[('Matthew 5:43-48', 'G5046', 'perfect'), ('James 1:4', 'G5046', 'perfect'), ('Hebrews 5:14', 'G5046', 'mature')],
     why="God isn't waiting for you to be flawless. He's growing you up. Maturity takes time, and He's patient with the process.")

card(id='hope', word='Hope', group='living', also=['hoped', 'expectation'],
     orig=[('G1680', 'elpis', 'el PEES')],
     usual="Wishful thinking, like hoping it doesn't rain.",
     meant="""Biblical hope is a confident expectation. It's sure, because it rests on God's promises. The only uncertain part is the timing. Hebrews calls it “an anchor of the soul, a hope both sure and steadfast.”

Paul says this hope “does not disappoint, because the love of God has been poured out within our hearts through the Holy Spirit.”""",
     verses=[('Hebrews 6:18-19', 'G1680', 'hope'), ('Romans 5:5', 'G1680', 'hope'), ('Titus 2:13', 'G1680', 'hope')],
     why="Christian hope isn't crossing your fingers. You can face hard days steady, because the ending is already secure.")

card(id='peace', word='Peace', group='living', also=['shalom', 'welfare', 'well being'],
     orig=[('H7965', 'shalom', 'shah LOME'), ('G1515', 'eirene', 'ay RAY nay')],
     usual="Peace and quiet, or the absence of fighting.",
     meant="""Shalom is much bigger than quiet. It means wholeness, everything as it should be: health, safety, right relationships, and well being. When Jeremiah told the exiles in Babylon to “seek the welfare of the city,” the word welfare is shalom.

The New Testament word, eirene, carries that same fullness. It starts with peace with God, which Jesus made possible, and it grows into “the peace of God, which surpasses all comprehension.”""",
     verses=[('Numbers 6:24-26', 'H7965', 'peace'), ('Jeremiah 29:7', 'H7965', 'welfare'), ('Romans 5:1', 'G1515', 'peace'), ('Philippians 4:7', 'G1515', 'peace')],
     why="God's peace isn't just a calm feeling. He's putting your whole life back together, and He sends you out to seek the good of your town too.")

card(id='trials', word='Trials and temptation', group='living', also=['trial', 'test', 'testing', 'tempted', 'temptation'],
     orig=[('G3986', 'peirasmos', 'pay ras MOSS'), ('G3985', 'peirazo', 'pay RAD zo')],
     usual="Trials come from God and temptations come from the devil, and they're completely different words.",
     meant="""In Greek, they come from the same family of words. The meaning depends on the purpose. A test is meant to prove and strengthen you. A temptation is meant to make you fall.

James shows both in one chapter. He says, “Consider it all joy, my brethren, when you encounter various trials,” and a few verses later he warns that no one should say God is tempting them. The same hard situation can become a test that grows you or a temptation that trips you, depending on how you respond.""",
     verses=[('James 1:2-3', 'G3986', 'trials'), ('James 1:12-14', 'G3985', 'tempted'), ('1 Corinthians 10:13', 'G3986', 'temptation')],
     why="When life gets hard, God isn't trying to make you fall. He's ready to use that very thing to make you stronger, and He “will provide the way of escape also.”")

card(id='church', word='Church', group='church', also=['churches', 'assembly', 'congregation'],
     orig=[('G1577', 'ekklesia', 'ek klay SEE ah')],
     usual="A building, or the event that happens on Sunday morning.",
     meant="""Ekklesia means an assembly, a gathering of people called together. In the New Testament it's never a building. It's always people.

When Saul persecuted the church, he went “entering house after house, and dragging off men and women.” He wasn't attacking buildings. He was going after people.""",
     verses=[('Matthew 16:18', 'G1577', 'church'), ('Acts 8:3', 'G1577', 'church'), ('1 Corinthians 1:2', 'G1577', 'church')],
     why="You don't just go to church. You are the church, and that's still true on Tuesday.")

card(id='worship', word='Worship', group='church', also=['bow', 'service', 'praise'],
     orig=[('G4352', 'proskuneo', 'pros koo NEH oh'), ('G2999', 'latreia', 'lah TRAY ah'), ('H7812', 'shachah', 'shah KHAH')],
     usual="The singing part of the service.",
     meant="""The most common New Testament word, proskuneo, pictures bowing down in honor before someone greater. The Hebrew word behind many Old Testament uses means to bow down too: “Come, let us worship and bow down.”

Paul also uses another word, latreia, which means service. In Romans 12:1 he calls offering your whole self to God your “spiritual service of worship.” Singing is worship. So is honest work, a kind word, and a life given to God.""",
     verses=[('John 4:23-24', 'G4352', 'worship'), ('Psalm 95:6', 'H7812', 'worship'), ('Romans 12:1', 'G2999', 'worship')],
     why="Worship doesn't end when the music stops. Your Monday can be an act of worship.")

card(id='fellowship', word='Fellowship', group='church', also=['sharing', 'partnership', 'participation', 'contribution'],
     orig=[('G2842', 'koinonia', 'koy noh NEE ah')],
     usual="Coffee and snacks after the service.",
     meant="""Koinonia means sharing something in common, a partnership. The first believers devoted themselves to fellowship, along with the apostles' teaching, breaking bread, and prayer.

The same word shows up when churches sent money for the poor believers in Jerusalem, and when Paul thanks the Philippians for their “participation in the gospel.” Fellowship is a shared life and a shared mission, not just friendly time together.""",
     verses=[('Acts 2:42', 'G2842', 'fellowship'), ('Romans 15:26', 'G2842', 'contribution'), ('Philippians 1:5', 'G2842', 'participation'), ('1 John 1:3', 'G2842', 'fellowship')],
     why="Coffee after church is great, but fellowship goes deeper: carrying each other's burdens and working side by side for the gospel.")

card(id='witness', word='Witness', group='church', also=['witnesses', 'testify', 'testimony', 'martyr'],
     orig=[('G3144', 'martus', 'MAR toos')],
     usual="Handing out tracts, or a pushy sales pitch for Jesus.",
     meant="""Martus was a courtroom word. A witness tells what they've personally seen and heard. Jesus told His followers, “you shall be My witnesses,” and Peter and John later said, “we cannot stop speaking about what we have seen and heard.”

So many early believers kept telling the truth about Jesus, even when it cost them their lives, that this word eventually gave us the English word martyr. Jesus calls Antipas “My witness, My faithful one, who was killed among you.”""",
     verses=[('Acts 1:8', 'G3144', 'witnesses'), ('Acts 4:20', None, 'seen and heard'), ('Revelation 2:13', 'G3144', 'witness')],
     why="You don't need a script to be a witness. You just tell the truth about what Jesus has done in your life.")

card(id='amen', word='Amen and hallelujah', group='church', also=['amen', 'hallelujah', 'praise the LORD', 'truly'],
     orig=[('H543', 'amen', 'ah MANE'), ('G281', 'amen', 'ah MANE'), ('G239', 'hallelouia', 'hah leh LOO yah')],
     usual="Words you say at the end of a prayer, or when the preacher makes a good point.",
     meant="""Amen comes from a Hebrew root about being firm and reliable. It means it's true, or so be it. When God's people said amen, they were putting their name to what was said.

Jesus used it in an unusual way. He put it first: “Truly, truly, I say to you.” In Greek that's amen, amen. He vouched for His own words before He spoke them.

Hallelujah joins two Hebrew words: halelu, which means all of you praise, and Yah, a short form of God's name. In the Psalms the NASB translates it, “Praise the LORD!” In Revelation 19 it's left as Hallelujah.""",
     verses=[('Deuteronomy 27:15', 'H543', 'Amen'), ('John 3:3', 'G281', 'Truly'), ('Psalm 150:1', 'H1984', 'Praise'), ('Revelation 19:1', 'G239', 'Hallelujah'), ('2 Corinthians 1:20', 'G281', 'Amen')],
     why="Next time you say amen, mean it. You're saying, I believe this is true, and I'm standing on it.")

# ---------------- checks ----------------
NT = ['Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians',
      '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation']
NT_FILE = ['61-Mt', '62-Mk', '63-Lk', '64-Jn', '65-Ac', '66-Ro', '67-1Co', '68-2Co', '69-Ga', '70-Eph', '71-Php', '72-Col', '73-1Th', '74-2Th', '75-1Ti', '76-2Ti', '77-Tit', '78-Phm', '79-Heb', '80-Jas', '81-1Pe', '82-2Pe', '83-1Jn', '84-2Jn', '85-3Jn', '86-Jud', '87-Re']
OT = {'Genesis': 'Gen', 'Exodus': 'Exod', 'Leviticus': 'Lev', 'Numbers': 'Num', 'Deuteronomy': 'Deut', 'Judges': 'Judg', 'Ruth': 'Ruth', 'Psalm': 'Ps', 'Proverbs': 'Prov', 'Isaiah': 'Isa', 'Jeremiah': 'Jer', 'Lamentations': 'Lam', 'Ezekiel': 'Ezek'}
# Hebrew verse numbers that differ from English (Psalm titles count as verse 1 in Hebrew).
# Where the SBL Greek text lists a word under another form of the same dictionary word.
GREEK_ALIAS = {'G1653': ['ἐλεάω'], 'G3084': ['λυτρόομαι']}
HEB_SHIFT = {('Psalm', 19): 1, ('Psalm', 51): 2}

def parse(ref):
    m = re.match(r'^(.+?) (\d+):(\d+)(?:-(\d+))?$', ref)
    return m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4) or m.group(3))

def plain(s):
    s = unicodedata.normalize('NFD', s)
    return ''.join(c for c in s if not unicodedata.combining(c)).lower().replace('ς', 'σ')

def load_dict(path):
    t = open(path, encoding='utf-8').read()
    return json.loads(t[t.index('{', t.index('= ')):t.rindex('}') + 1])

def main():
    sdir, gdir, hdir, nasb_path = sys.argv[1:5]
    greek = load_dict(f'{sdir}/strongs-greek-dictionary.js')
    hebrew = load_dict(f'{sdir}/strongs-hebrew-dictionary.js')
    nasb = json.load(open(nasb_path, encoding='utf-8'))
    problems = []
    gnt = {}
    def nt_lemmas(book, ch, v):
        i = NT.index(book)
        if i not in gnt:
            gnt[i] = {}
            for line in open(f'{gdir}/{NT_FILE[i]}.txt', encoding='utf-8'):
                p = line.split()
                gnt[i].setdefault(p[0], set()).add(plain(p[-1]))
        return gnt[i].get(f'{i + 1:02d}{ch:02d}{v:02d}', set())
    hb = {}
    def ot_numbers(book, ch, v):
        f = OT[book]
        if f not in hb:
            hb[f] = {}
            x = open(f'{hdir}/{f}.xml', encoding='utf-8').read()
            for vm in re.finditer(r'<verse osisID="([^"]+)">(.*?)</verse>', x, re.S):
                hb[f][vm.group(1)] = {n for l in re.findall(r'lemma="([^"]+)"', vm.group(2)) for n in re.findall(r'\d+', l)}
        return hb[f].get(f'{f}.{ch}.{v + HEB_SHIFT.get((book, ch), 0)}', None)

    def lemma(num):
        d = (greek if num[0] == 'G' else hebrew).get(num)
        if not d: problems.append(f'no Strongs {num}'); return ''
        l = d['lemma']
        if num[0] == 'H':  # show Hebrew without vowel points; the dictionary's pointing isn't always right
            l = ''.join(c for c in unicodedata.normalize('NFD', l) if not unicodedata.combining(c))
        return l

    norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', s.lower().replace('’', "'").replace("'", ''))).strip()
    ids = set()
    out = []
    for w in W:
        if w['id'] in ids: problems.append(f'duplicate id {w["id"]}')
        ids.add(w['id'])
        if w['group'] not in dict(GROUPS): problems.append(f'{w["id"]}: bad group')
        texts = ' '.join(nasb.get(r, '') for r, _, _ in w['verses'])
        for ref, num, eng in w['verses']:
            book, ch, a, z = parse(ref)
            t = nasb.get(ref)
            if not t: problems.append(f'{w["id"]}: no NASB text for {ref}'); continue
            if not re.search(r'\b' + re.escape(eng) + r'\b', t): problems.append(f'{w["id"]}: “{eng}” not in NASB {ref}')
            if not num: continue
            found = False
            for v in range(a, z + 1):
                if book in NT:
                    if {plain(x) for x in [lemma(num), *GREEK_ALIAS.get(num, [])]} & nt_lemmas(book, ch, v): found = True
                else:
                    nums = ot_numbers(book, ch, v)
                    if nums is None: problems.append(f'{w["id"]}: no Hebrew verse {ref}')
                    elif str(int(num[1:])) in nums: found = True
            if not found: problems.append(f'{w["id"]}: {num} ({lemma(num)}) not in {ref}')
        body = ' '.join([w['usual'], w['meant'], w['why']])
        for q in re.findall(r'“(.+?)”', body):
            if norm(q) not in norm(texts): problems.append(f'{w["id"]}: quote not in its verses: {q}')
        if '"' in body: problems.append(f'{w["id"]}: straight double quote')
        if re.search(r'[–—]| - |[&#@*]', body): problems.append(f'{w["id"]}: dash or symbol')
        out.append({
            'id': w['id'], 'word': w['word'], 'group': w['group'], 'also': w['also'],
            'orig': [{'strongs': n, 'lang': 'Greek' if n[0] == 'G' else 'Hebrew', 'script': lemma(n), 'translit': tr, 'say': say} for n, tr, say in w['orig']],
            'usual': w['usual'], 'meant': w['meant'].split('\n\n'), 'verses': [r for r, _, _ in w['verses']], 'why': w['why'],
        })
    if problems:
        print('\n'.join(problems)); sys.exit(1)
    root = __file__.rsplit('/scripts/', 1)[0]
    js = ('// Bible Words: commonly misunderstood words, with the Hebrew or Greek behind them.\n'
          '// Generated by scripts/bible_words.py, which checks every word, verse, and quote. Edit that file, not this one.\n'
          '// Hebrew and Greek spellings come from Strong\'s dictionary (openscriptures/strongs, CC-BY-SA).\n\n'
          f'export const WORD_GROUPS = {json.dumps([{"id": g, "label": l} for g, l in GROUPS], ensure_ascii=False, indent=2)}\n\n'
          f'export const BIBLE_WORDS = {json.dumps(out, ensure_ascii=False, indent=2)}\n')
    open(f'{root}/src/portal/member/bibleWords.js', 'w', encoding='utf-8').write(js)
    print(f'{len(out)} words, {sum(len(w["verses"]) for w in out)} verses, all checks passed')

if __name__ == '__main__':
    main()
