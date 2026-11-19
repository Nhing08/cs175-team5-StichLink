'use client'

import { useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { PhotoUpload } from '../components/photo-upload'
import type { Service } from '../types'
import type { CustomerCartItem } from './customer-types'

type QuestionScreenProps = {
  service: Service
  initialItem?: CustomerCartItem
  onBack: () => void
  onAdd: (item: CustomerCartItem) => void
}

const GARMENT_OPTIONS = [
  'Blouse',
  'T-shirt',
  'Jacket',
  'Dress',
  'Pants',
  'Sweater',
  'Skirt',
  'Coat',
  'Suit',
  'Gown',
  'Other',
]

export function QuestionScreen({
  service,
  initialItem,
  onBack,
  onAdd,
}: QuestionScreenProps) {
  const [garment, setGarment] = useState(initialItem?.garment ?? 'Pants')
  const [material, setMaterial] = useState(initialItem?.material || 'Cotton')
  const [answers, setAnswers] = useState<Record<string, string>>(
    initialItem?.answers ?? {}
  )
  const [photos, setPhotos] = useState(initialItem?.photos ?? {})

  const isStandardButtonService =
    service.id === 'button-byo' || service.id === 'button-shop'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!photos.front || !photos.back) return

    const quantity =
      isStandardButtonService && answers['Number of buttons to replace'] === '2 buttons' ? 2 : 1

    onAdd({
      service,
      garment,
      material,
      answers,
      photos,
      quantity,
    })
  }

  return (
    <main className="flow-page">
      <section className="flow-card">
        <button className="back-button" type="button" onClick={onBack}>
          <ArrowLeft aria-hidden="true" size={16} />
          <span>Back to fixes</span>
        </button>

        <p className="eyebrow">{service.name}</p>
        <h1>
          {isStandardButtonService
            ? `${service.price} per button`
            : service.price}
        </h1>
        <p>{service.turnaround} · Riverside pickup and return</p>

        <p className="question-pricing-note">
          Starting prices cover straightforward work on standard, unlined
          fabrics. Formalwear and complex repairs can be submitted for
          assessment; the final quote is confirmed before work begins.
        </p>

        <form onSubmit={submit}>
          <label>
            What type of clothing?
            <select
              value={garment}
              onChange={event => setGarment(event.target.value)}
            >
              {GARMENT_OPTIONS.map(item => (
                <option key={item} value={item}>
                  {item === 'Other' ? 'Other / formalwear' : item}
                </option>
              ))}
            </select>
          </label>

          <label>
            What type of material?
            <input
              value={material}
              onChange={event => setMaterial(event.target.value)}
              required
              maxLength={100}
            />
          </label>

          {service.questions?.map((question, index) => (
            <label key={`${service.id}-${question}`}>
              {question}
              <textarea
                value={answers[question] ?? ''}
                onChange={event =>
                  setAnswers({
                    ...answers,
                    [question]: event.target.value,
                  })
                }
                required
                maxLength={500}
              />
            </label>
          ))}

          <label>
            Specific instructions
            <textarea
              value={answers['Specific instructions'] ?? ''}
              onChange={event =>
                setAnswers({
                  ...answers,
                  'Specific instructions': event.target.value,
                })
              }
              maxLength={500}
            />
          </label>

          {isStandardButtonService && (
            <label>
              Number of buttons to replace
              <select
                value={answers['Number of buttons to replace'] ?? '1 button'}
                onChange={event =>
                  setAnswers({
                    ...answers,
                    'Number of buttons to replace': event.target.value,
                  })
                }
              >
                <option value="1 button">1 button</option>
                <option value="2 buttons">2 buttons</option>
              </select>
            </label>
          )}

          <div className="garment-photo-section">
            <div>
              <h2>Garment photos</h2>
              <p>
                Upload clear front and back photos of the garment. JPG, PNG, or
                WebP; up to 8 MB each.
              </p>
            </div>

            <PhotoUpload
              label="Front of garment"
              description="Show the full front."
              file={photos.front}
              onFileChange={front =>
                setPhotos(current => ({ ...current, front }))
              }
              required
            />

            <PhotoUpload
              label="Back of garment"
              description="Show the full back."
              file={photos.back}
              onFileChange={back =>
                setPhotos(current => ({ ...current, back }))
              }
              required
            />

          </div>

          <button className="button button-primary" type="submit">
            Add to cart
          </button>
        </form>
      </section>
    </main>
  )
}
