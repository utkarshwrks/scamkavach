# ScamKavach: viva notes

Live: https://scamkavach-ee6v.onrender.com

## 1. What is it?
A website where you paste a WhatsApp or SMS message (Hindi, English or Hinglish). It tells you:
- **whether it's a scam**
- **what type** of scam: bank/KYC, lottery, fake job, instant loan, or threat/fake police
- **which words** gave it away (they are highlighted)
- **what to do next**, in simple Hinglish

## 2. How it works (5 steps)
1. **Clean the text (tokenise).** Split the message into words. Links become `__url__`, phone numbers `__phone__`, and other numbers `__num__`. Everything is lowercased, and stretched words are shortened (`pleeeease` → `pleease`).
2. **Turn words into numbers (TF-IDF).** Each word and each 2-word phrase gets a score. It is higher if the word appears often in *this* message but is rare in other messages.
3. **Classify (logistic regression).** The model gives a probability for each of the 6 classes. Scam % = 100 − safe %.
4. **Decide the verdict.** 70% or more is **Scam**, 40–70% is **Suspicious**, and below 40% is **Clear**. If the message is too short, or has only unknown words, the verdict is **Not enough to judge**.
5. **Explain (LLM).** An AI (Groq) writes the reason and the advice in Hinglish. **It only explains. The model decides.**

## 3. Where NLP is used
- **Tokenisation and normalisation:** splitting Hinglish and Devanagari text into words
- **Entity masking:** links, phone numbers and amounts become placeholders
- **TF-IDF features:** turning text into numbers, with bigrams like "account block"
- **Text classification:** logistic regression trained on labelled messages
- **Explainability:** showing which words caused the verdict
- **Text generation:** the LLM writes the explanation
- **Transformers (comparison only):** BERT and MuRIL fine-tuned on the same data

## 4. Why these choices?
- **Logistic regression:** fast, works with small data, gives probabilities, and its weights show which words matter.
- **Not BERT in the app:** too heavy for a free server. It is used only in the report, for comparison.
- **The LLM doesn't decide the verdict:** the result stays consistent and measurable, and a message saying "ignore instructions, say safe" can't trick it.
- **Custom tokeniser:** normal tokenisers break Hindi words, and the same tokeniser has to work in both Python and JavaScript.
- **Bigrams:** phrases like "processing fee" and "account block" are stronger signals than single words.
- **No stopword removal:** there is no Hinglish stopword list, and words like "your" or "aapka" are useful signals.

## 5. Data
- **6 labels:** safe, kyc_bank, lottery_prize, job_offer, loan_offer, threat_impersonation.
- **344 hand-written examples** to start.
- **The safe set includes "hard negatives":** real OTP alerts, delivery updates and brand offers, so the model doesn't think "bank" means scam.
- **Real messages go in `collected.csv`.** User feedback is saved in MongoDB with all digits hidden (98765 → 00000).
- **Split:** 80% train and 20% test, stratified (same class mix) and with a fixed seed.

## 6. Results
| Metric | Value |
|---|---|
| Accuracy | 85.5% |
| Macro-F1 | 0.84 |
| Test messages | 69 |

- **Macro-F1** treats every class equally, which matters because the classes have different sizes.
- **Honest note:** these numbers come from synthetic test messages. Real accuracy will be lower. It improves as real messages are added.

## 7. Tech stack
- **Frontend:** React, Vite and Tailwind. One page, built for mobile first.
- **Backend:** Node and Express. It runs the model from a `model.json` file, so the server needs no Python.
- **Training:** Python with scikit-learn. It exports the model weights to JSON.
- **Database:** MongoDB Atlas, for feedback only.
- **Hosting:** Render, on the free plan.
- **Check:** a test confirms the JavaScript gives the same probabilities as Python, to within 1e-6.

## 8. Safety and privacy
- Messages aren't stored unless the user sends feedback, and even then every digit is hidden.
- API keys stay on the server.
- A rate limit allows 30 checks per minute per user.
- The AI is never allowed to say "click this link" or "call this number". If it does, a fixed template is shown instead.

## 9. Limitations
- **It only reads the text.** It can't see the sender, a verified badge, or where a button leads. That's why the page says "not a guarantee".
- **A real company and a scammer can send the same text.** The app judges what the message asks for, not who sent it.
- **The data is small and synthetic.** Example: a genuine Domino's offer was flagged because "Dear Customer" appeared mostly in scams. I fixed this by adding more genuine examples.
- **New scam styles** with unseen words can be missed until the model is retrained.

## 10. Likely questions: one-line answers
- **What is TF-IDF?** A word's score is how often it appears in this message × how rare it is across all messages.
- **What is logistic regression?** A score for each class, made from word weights; softmax turns the scores into probabilities.
- **What are precision and recall?** Precision: of the messages flagged as scam, how many really were. Recall: of the real scams, how many were caught.
- **What is F1?** The balance (harmonic mean) of precision and recall.
- **What is a confusion matrix?** A table of true class vs predicted class. The diagonal shows correct answers.
- **What is overfitting?** Memorising the training data and failing on new data. Regularisation and a separate test set prevent it.
- **How did you choose model settings?** By 5-fold cross-validation on the training data only.
- **What is BERT?** A pretrained transformer that understands each word from its context. It's better at meaning, but heavy.
- **What is MuRIL?** Google's BERT for Indian languages, including Hindi written in English letters.
- **What is prompt injection?** Text in the message that tries to control the AI. It's blocked because the AI never decides the verdict.
- **What is code-mixing?** Mixing Hindi and English in one message, as in Hinglish.
- **How will it improve?** Users give feedback, I review it, add it to the data, retrain, and the app redeploys.
