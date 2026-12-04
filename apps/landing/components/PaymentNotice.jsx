import { paymentContacts } from "@egc/shared/club.js";

// Players outside ESISA: the place is only confirmed once the entry fee is paid.
// fee: the event's entry fee in MAD, if staff set one.
export default function PaymentNotice({ labels, fee, title = labels.paymentTitle }) {
  return (
    <div className="space-y-3 border border-accent bg-panel p-5">
      <p className="font-display text-lg font-bold uppercase">{title}</p>
      {fee ? <p className="font-bold">{labels.entryFee} : {labels.feeAmount.replace("{fee}", fee)}</p> : null}
      <p>{labels.paymentNotice}</p>
      <ul className="space-y-2">
        {paymentContacts.map((contact) => (
          <li key={contact.phone} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold">{contact.name}</span>
            <a href={`tel:${contact.phone}`} className="underline">{contact.display}</a>
            <a href={`https://wa.me/${contact.phone.slice(1)}`} target="_blank" rel="noopener" className="text-accent underline">WhatsApp</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
