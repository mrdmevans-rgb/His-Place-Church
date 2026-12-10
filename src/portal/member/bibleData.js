// Content for the Bible growth pages: the big story, the books, and the Bible check.
// Verse references follow the NASB 1995.

// The Bible's big story in eight parts. These match the eight lessons of
// "The Big Story of the Bible" in the study library.
export const ERAS = [
  { title: 'Creation', books: 'Genesis 1 to 2', read: 'Genesis 1-2', text: 'God makes everything and calls it very good. People are made in His image to know Him and care for His world.' },
  { title: 'The Fall', books: 'Genesis 3 to 11', read: 'Genesis 3', text: "Adam and Eve trust their own judgment over God's word. Sin and death enter the world and spread fast, but God promises a rescuer (Genesis 3:15)." },
  { title: 'The Promise', books: 'Genesis 12 to 50', read: 'Genesis 12:1-3', text: "God promises Abraham a people, a land, and a blessing for all the families of the earth. The promise passes to Isaac, Jacob, and Jacob's twelve sons." },
  { title: 'Rescue and the Law', books: 'Exodus to Deuteronomy', read: 'Exodus 12', text: 'God rescues Israel from slavery in Egypt through Moses and the Passover, gives His Law at Mount Sinai, and lives among His people in the tabernacle.' },
  { title: 'Land, Kings, and Prophets', books: 'Joshua to 2 Chronicles, and most of the prophets', read: '2 Samuel 7', text: 'Israel enters the land and asks for a king. God promises David a forever throne. The kingdom splits, and prophets warn the people to turn back to God.' },
  { title: 'Exile and Return', books: 'Ezra, Nehemiah, Esther, Daniel, and the last prophets', read: 'Nehemiah 8', text: 'Babylon destroys Jerusalem. After seventy years the exiles come home, rebuild, and wait for the promised King. About four hundred years pass between the Testaments.' },
  { title: 'Jesus', books: 'Matthew, Mark, Luke, and John', read: 'John 1', text: 'Every promise comes together in Jesus. He lives the life we could not, dies for our sins, and rises again on the third day.' },
  { title: 'The Church and New Creation', books: 'Acts to Revelation', read: 'Revelation 21', text: 'The Holy Spirit comes and the church spreads to the nations. Jesus will return and make all things new, and God will live with His people forever.' },
]

// Every book, in order, with a one-line introduction.
export const BOOK_GROUPS = [
  { testament: 'Old Testament', group: 'The Law', books: [
    ['Genesis', 'Beginnings: creation, the fall, the flood, and God’s promise to Abraham, carried through Isaac, Jacob, and Joseph.'],
    ['Exodus', 'God rescues Israel from slavery in Egypt, gives the Law at Mount Sinai, and comes to live among His people in the tabernacle.'],
    ['Leviticus', 'How a sinful people can live near a holy God: sacrifices, priests, and the call to “be holy, for I am holy” (11:44).'],
    ['Numbers', 'Forty years in the wilderness. The people grumble and doubt, and God stays faithful anyway.'],
    ['Deuteronomy', 'Moses’ farewell sermons on the edge of the Promised Land, calling Israel to love the Lord with all their heart (6:4-5).'],
  ] },
  { testament: 'Old Testament', group: 'History', books: [
    ['Joshua', 'Israel enters and settles the land God promised, under Joshua’s leadership.'],
    ['Judges', 'A cycle of sin, trouble, crying out, and rescue, in days when “everyone did what was right in his own eyes” (21:25).'],
    ['Ruth', 'A Moabite widow’s loyalty and a kinsman redeemer, in the family line that leads to King David.'],
    ['1 Samuel', 'Israel asks for a king. The stories of Samuel, Saul, and young David.'],
    ['2 Samuel', 'David’s reign, God’s promise of a forever throne (chapter 7), and the high cost of David’s sin.'],
    ['1 Kings', 'Solomon’s wisdom and temple, then the kingdom splits in two. Elijah stands against idolatry.'],
    ['2 Kings', 'Elisha’s ministry and the slow fall of both kingdoms, ending with exile to Assyria and then Babylon.'],
    ['1 Chronicles', 'Israel’s history retold for the returning exiles, centered on David and the worship of God.'],
    ['2 Chronicles', 'The kings of Judah, with a focus on the temple, revival, and God’s mercy to the humble (7:14).'],
    ['Ezra', 'Exiles return from Babylon, rebuild the temple, and recommit to God’s Law.'],
    ['Nehemiah', 'Jerusalem’s walls are rebuilt in fifty-two days (6:15) through prayer and hard work.'],
    ['Esther', 'God quietly protects His people in Persia through a Jewish queen. His name never appears in the book, but His hand is everywhere.'],
  ] },
  { testament: 'Old Testament', group: 'Poetry and Wisdom', books: [
    ['Job', 'A righteous man suffers, his friends get it wrong, and God answers out of the whirlwind.'],
    ['Psalms', 'One hundred fifty songs and prayers for every season of life: praise, sorrow, confession, and trust.'],
    ['Proverbs', 'Practical wisdom for everyday life, starting with “the fear of the Lord” (1:7).'],
    ['Ecclesiastes', 'Life “under the sun” without God is vapor. Fear God and keep His commandments (12:13).'],
    ['Song of Solomon', 'A poem celebrating the love between a husband and wife.'],
  ] },
  { testament: 'Old Testament', group: 'Major Prophets', books: [
    ['Isaiah', 'Judgment and comfort, with clear pictures of the coming Messiah, including the suffering servant (chapter 53).'],
    ['Jeremiah', 'The weeping prophet warns Judah before Babylon conquers it and promises a new covenant (31:31-34).'],
    ['Lamentations', 'Five poems of grief over Jerusalem’s fall, with hope at the center: His mercies are new every morning (3:22-23).'],
    ['Ezekiel', 'A prophet among the exiles sees God’s glory, judgment on Jerusalem, and a valley of dry bones brought to life.'],
    ['Daniel', 'Faithfulness in Babylon, from the fiery furnace to the lions’ den, and visions of a kingdom that will never end.'],
  ] },
  { testament: 'Old Testament', group: 'Minor Prophets', books: [
    ['Hosea', 'The prophet’s marriage to an unfaithful wife pictures God’s faithful love for unfaithful Israel.'],
    ['Joel', 'A locust plague points to the Day of the Lord and the promise that God will pour out His Spirit (2:28).'],
    ['Amos', 'A shepherd calls Israel to justice: “let justice roll down like waters” (5:24).'],
    ['Obadiah', 'The shortest book in the Old Testament: judgment on Edom for turning on its brother Israel.'],
    ['Jonah', 'A prophet runs from God, is swallowed by a great fish, and learns about God’s mercy to Nineveh.'],
    ['Micah', 'Judgment and hope, including Bethlehem as the Messiah’s birthplace (5:2) and what the Lord requires (6:8).'],
    ['Nahum', 'A message about Nineveh again, this time announcing its fall.'],
    ['Habakkuk', 'A prophet brings his questions to God and learns that “the righteous will live by his faith” (2:4).'],
    ['Zephaniah', 'The coming Day of the Lord, and a God who rejoices over His people with shouts of joy (3:17).'],
    ['Haggai', 'A call to the returned exiles to stop putting it off and finish rebuilding the temple.'],
    ['Zechariah', 'Visions that encourage the rebuilders, with many pictures of the coming King, including one riding on a donkey (9:9).'],
    ['Malachi', 'The last Old Testament prophet calls a careless people back to wholehearted worship and promises a messenger to prepare the way (3:1).'],
  ] },
  { testament: 'New Testament', group: 'The Gospels', books: [
    ['Matthew', 'Jesus is the promised King, the Son of David, who fulfills the Old Testament. Includes the Sermon on the Mount (chapters 5 to 7).'],
    ['Mark', 'The fast-moving Gospel of Jesus the Servant, who came “to give His life a ransom for many” (10:45).'],
    ['Luke', 'A careful, orderly account (1:3) of Jesus, who came “to seek and to save that which was lost” (19:10).'],
    ['John', 'Written “so that you may believe that Jesus is the Christ, the Son of God” (20:31).'],
  ] },
  { testament: 'New Testament', group: 'History', books: [
    ['Acts', 'The Holy Spirit comes, and the church spreads from Jerusalem to Rome (1:8).'],
  ] },
  { testament: 'New Testament', group: 'Paul’s Letters', books: [
    ['Romans', 'Paul’s fullest explanation of the gospel: all have sinned, and God makes us right with Him by faith in Christ.'],
    ['1 Corinthians', 'Paul corrects a gifted but divided church: unity, purity, spiritual gifts, love (chapter 13), and the resurrection (chapter 15).'],
    ['2 Corinthians', 'Paul’s most personal letter: God’s power is made perfect in weakness (12:9).'],
    ['Galatians', 'We’re made right with God by faith in Christ, not by keeping the Law. Freedom in Christ.'],
    ['Ephesians', 'Every spiritual blessing in Christ, and how to walk worthy of that calling.'],
    ['Philippians', 'A joyful letter from prison: “to live is Christ and to die is gain” (1:21).'],
    ['Colossians', 'Christ is over all things, and He’s all we need.'],
    ['1 Thessalonians', 'Encouragement for a young church about living to please God and the Lord’s return.'],
    ['2 Thessalonians', 'Clearing up confusion about the Day of the Lord, and a call to keep working faithfully.'],
    ['1 Timothy', 'Paul guides a young pastor on leadership, sound teaching, and church life.'],
    ['2 Timothy', 'Paul’s last letter before his death: guard the gospel and preach the Word (4:2).'],
    ['Titus', 'Sound teaching leads to good works, written to a leader of the churches on Crete.'],
    ['Philemon', 'Paul asks a believer to welcome back Onesimus, a runaway slave, as a brother in Christ.'],
  ] },
  { testament: 'New Testament', group: 'General Letters', books: [
    ['Hebrews', 'Jesus is greater than the angels, Moses, and the old priesthood, so hold fast to Him. The great chapter on faith is chapter 11.'],
    ['James', 'Real faith shows up in how we live: in trials, our words, our money, and our works.'],
    ['1 Peter', 'Hope and holy living for believers who are suffering.'],
    ['2 Peter', 'Grow in grace, watch out for false teachers, and be ready for the Lord’s return.'],
    ['1 John', 'How you can know you have eternal life (5:13): believe, obey, and love.'],
    ['2 John', 'Walk in truth and love, and don’t welcome false teachers.'],
    ['3 John', 'Thanks for showing hospitality to faithful workers.'],
    ['Jude', 'Contend earnestly for the faith (verse 3).'],
  ] },
  { testament: 'New Testament', group: 'Prophecy', books: [
    ['Revelation', 'Jesus wins. Visions of His victory, His return, and a new heaven and a new earth.'],
  ] },
]

// The Bible check. Private, and you can take it as often as you like.
// a = index of the right answer.
export const CHECK = [
  { q: 'How many books are in the Bible?', c: ['39', '52', '66', '73'], a: 2, why: '39 in the Old Testament and 27 in the New Testament.' },
  { q: 'Which book comes first in the New Testament?', c: ['Matthew', 'Mark', 'Acts', 'Romans'], a: 0, why: 'Matthew opens the New Testament with the family line of Jesus, the son of David and son of Abraham.', ref: 'Matthew 1:1' },
  { q: 'Which list is in the right order, from first to last?', c: ['Moses, Abraham, David, Daniel', 'Abraham, Moses, David, Daniel', 'Abraham, David, Moses, Daniel', 'Daniel, Abraham, Moses, David'], a: 1, why: 'Abraham (Genesis), then Moses (Exodus), then King David, then Daniel in the exile to Babylon.' },
  { q: 'Who led Israel out of slavery in Egypt?', c: ['Joshua', 'Abraham', 'Moses', 'Joseph'], a: 2, why: 'God called Moses at the burning bush to bring His people out of Egypt.', ref: 'Exodus 3:10' },
  { q: 'God promised which king that his throne would last forever?', c: ['Saul', 'David', 'Solomon', 'Hezekiah'], a: 1, why: 'God made this covenant with David, and it is fulfilled in Jesus, the Son of David.', ref: '2 Samuel 7:12-16' },
  { q: 'Which empire destroyed Jerusalem and carried Judah into exile?', c: ['Egypt', 'Rome', 'Greece', 'Babylon'], a: 3, why: 'The army of Nebuchadnezzar, king of Babylon, burned the temple and carried the people away.', ref: '2 Kings 25:8-11' },
  { q: 'What are Matthew, Mark, Luke, and John called?', c: ['The Gospels', 'The Epistles', 'The Prophets', 'The Law'], a: 0, why: 'Gospel means good news. These four books tell the good news of Jesus’ life, death, and resurrection.' },
  { q: 'Which book tells how the church began and spread?', c: ['Romans', 'Acts', 'Hebrews', 'Revelation'], a: 1, why: 'Acts follows the church from Jerusalem all the way to Rome, just as Jesus said it would.', ref: 'Acts 1:8' },
  { q: 'Where was Jesus born?', c: ['Nazareth', 'Jerusalem', 'Bethlehem', 'Capernaum'], a: 2, why: 'Just as Micah 5:2 foretold, Jesus was born in Bethlehem.', ref: 'Luke 2:4-7' },
  { q: 'God promised Abraham that through him what would be blessed?', c: ['Only the land of Canaan', 'All the families of the earth', 'The kings of Egypt', 'The city of Jerusalem'], a: 1, why: 'Paul calls this promise the gospel preached ahead of time (Galatians 3:8). It comes true in Jesus.', ref: 'Genesis 12:3' },
  { q: 'Which book is mostly songs and prayers?', c: ['Proverbs', 'Psalms', 'Leviticus', 'Jude'], a: 1, why: 'Psalms holds 150 songs and prayers for every part of life.' },
  { q: 'What is the last book of the Bible?', c: ['Jude', 'Malachi', 'Revelation', '3 John'], a: 2, why: 'Revelation ends with a new heaven and a new earth, where God lives with His people.', ref: 'Revelation 21:1-4' },
  { q: '“For by grace you have been saved through faith” comes from which book?', c: ['Ephesians', 'James', 'Genesis', 'Psalms'], a: 0, why: 'Ephesians 2:8-9 says salvation is God’s gift, not the result of works.', ref: 'Ephesians 2:8-9' },
  { q: 'In a Bible reference like John 3:16, what does the 3 stand for?', c: ['The verse', 'The chapter', 'The page', 'The book number'], a: 1, why: 'Book, then chapter, then verse. John 3:16 is the book of John, chapter 3, verse 16.' },
  { q: 'After praying, what’s the best first step when you study a passage?', c: ['Look up what others think it means', 'Pick one verse that stands out', 'Read the whole passage carefully and notice what it actually says', 'Decide how to apply it'], a: 2, why: 'Observe first. Read it in context before deciding what it means or how to apply it.' },
  { q: 'Which of these is NOT one of the Ten Commandments?', c: ['You shall not steal', 'Honor your father and your mother', 'Remember the sabbath day, to keep it holy', 'Give a tenth of your income'], a: 3, why: 'The tithe is taught elsewhere in the Law, but it isn’t one of the Ten Commandments.', ref: 'Exodus 20:1-17' },
  { q: 'Who denied knowing Jesus three times?', c: ['Judas', 'Thomas', 'Peter', 'John'], a: 2, why: 'Peter denied Jesus three times, and after the resurrection Jesus restored him.', ref: 'Luke 22:54-62' },
  { q: 'What happened on the day of Pentecost in Acts 2?', c: ['Jesus was born', 'The Holy Spirit came on the believers', 'Jesus fed five thousand', 'Paul met Jesus on the road'], a: 1, why: 'The Holy Spirit came, Peter preached, and about three thousand people believed.', ref: 'Acts 2:1-4, 41' },
  { q: 'Which prophet wrote that the Messiah would be “pierced through for our transgressions”?', c: ['Isaiah', 'Jonah', 'Amos', 'Haggai'], a: 0, why: 'Isaiah wrote this about seven hundred years before the cross.', ref: 'Isaiah 53:5' },
  { q: 'What does the word gospel mean?', c: ['The Law', 'Good news', 'A song', 'A promise'], a: 1, why: 'The gospel is the good news that Jesus died for our sins and rose again.', ref: '1 Corinthians 15:1-4' },
]
