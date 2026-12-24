/* Every number and house rule in one place, so a playtest can change them without touching the game.
   agreed: Anu said so. test: a proposal we are trying out. */
(function (root) {
  const CONFIG = {
    startMarbles: 30,            // test

    /* Sonny's loan (test): borrow 10, owe 12. At camp, pay 2 to wait. Can't pay: work it off. */
    loan: { get: 10, owe: 12, maxAtOnce: 2, waitFee: 2 },
    /* From a player's second loan on there is small print. Read it out and Sonny crosses it off. (test) */
    finePrint: { on: true, fromLoan: 2, fee: 3 },
    /* Working it off (test): Sonny picks your question, puts up the bet and keeps most of what you win. */
    work: { bet: 15, keeps: 12 },

    /* A right claim, Back or Doubt wins what you bet. (agreed) */
    bets: [5, 10, 20],           // test
    sideStakes: [5, 10, 20],     // test

    hintCost: 5,                 // fixed cost: agreed. The number: test
    rent: 4,                     // paid to the owner. test
    ownUse: 2,                   // what an owner pays to use their own item. test
    toolboxCovers: 10,           // the Toolbox gives back up to this much of a wrong bet. test
    stealFee: 5,                 // test
    stealFloor: 5,               // a right steal always earns at least this on top of the fee. test

    /* Sonny plays for "something else" at camp (test) */
    deals: { on: true, itemPrize: 20, refuseFee: 2 },

    questionsEach: { 2: 2, 3: 1, 4: 1 },   // per stop and per camp, by number of players. test
    categoriesOffered: 6,                  // test
    countPrize: 5,                         // "What did we pass?" test

    /* The chase, in kilometres. Fuel is right answers: agreed. The numbers: test */
    chase: { start: 12, tank: 3, picklesPerLeg: 4 },

    localName: 'Nana Ghee',      // test
  };
  if (typeof module !== 'undefined') module.exports = CONFIG; else root.CONFIG = CONFIG;
})(globalThis);
