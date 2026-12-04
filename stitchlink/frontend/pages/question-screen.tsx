'use client'

import { useState, type FormEvent } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { PhotoUpload } from '../components/photo-upload'
import { sampleServices } from '../../backend/data/sample'
import type { Service } from '../types'
import type { CustomerCartItem } from './customer-types'

type QuestionScreenProps = {
  service?: Service
  initialItem?: CustomerCartItem
  onBack: () => void
  onAdd: (item: CustomerCartItem) => void
}

const CLOTHING_OPTIONS = [
  'Pants', 
  'Jeans',
  'Blouse', 
  'T-shirt',
  'Dress', 
  'Jacket', 
  'Skirt', 
  'Other'
]

const MATERIAL_OPTIONS = [
  'Cotton', 
  'Denim', 
  'Linen', 
  'Silk', 
  'Wool', 
  'Polyester', 
  'Spandex',
  'Other'
]

export function QuestionScreen({
  service: initialService,
  initialItem,
  onBack,
  onAdd,
}: QuestionScreenProps) {
  const [service, setService] = useState<Service | null>(
  initialItem?.service ?? (initialService?.id ? initialService : null))
  const [garment, setGarment] = useState(initialItem?.garment ?? '')
  const [customGarment, setCustomGarment] = useState('')
  const [material, setMaterial] = useState(initialItem?.material || '')
  const [customMaterial, setCustomMaterial] = useState('')
  const [color, setColor] = useState(initialItem?.answers?.['Color'] ?? '')
  const [description, setDescription] = useState(initialItem?.answers?.['Description'] ?? '')
  const [answers, setAnswers] = useState<Record<string, string>>(initialItem?.answers ?? {})
  const [photos, setPhotos] = useState(initialItem?.photos ?? {})
  const savedSize = initialItem?.answers?.['Size'] ?? initialItem?.answers?.['size'] ?? ''
  const savedIsNumber = savedSize.startsWith('Size ') || savedSize === 'Custom'
  const [selectedSize, setSelectedSize] = useState<string>(savedIsNumber ? 'Number' : savedSize)
  const [numericSize, setNumericSize] = useState<string>(savedSize.startsWith('Size ') ? savedSize.replace('Size ', '') : '')
  
  const isEditing = Boolean(initialItem)

  const isStandardButtonService = Boolean(
    service?.id === 'button-byo' || service?.id === 'button-shop' || service?.id === 'button')

  
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    
    const finalGarment = garment === 'Other' && customGarment.trim() ? customGarment : garment
    const finalMaterial = material === 'Other' && customMaterial.trim() ? customMaterial : material
    const finalSize = selectedSize === 'Number' ? (numericSize ? `Size ${numericSize}` : 'Custom') : selectedSize
   
    if (!photos.front || !photos.back) return
    if (!service) return

    const quantity =
      isStandardButtonService && answers['Number of buttons to replace'] === '2 buttons' ? 2 : 1

    onAdd({
      service,
      garment: finalGarment,
      material: finalMaterial,
      answers: {
        ...answers,
        ...(color ? { Color: color } : {}),
        ...(description ? { Description: description } : {}),
        size: finalSize,
      },
      photos,
      quantity,
    })
  }

  // formatting styles
  const cardStyle: React.CSSProperties = {
    padding: '32px 28px',
    marginBottom: '24px',
    background: '#fffdfb',
    borderRadius: '28px',
    border: '1px solid rgba(186, 154, 136, 0.28)',
    boxShadow: '0 4px 20px rgba(51, 31, 15, 0.04)',
  }

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    background: '#f5eae6',
    color: '#331f0f',
    fontWeight: 600,
    fontSize: '15px',
    marginRight: '12px',
  }

  return (
    <main
      style={{
        width: '100%',
        minHeight: '100vh',
        background: 'var(--paper, #f5eae6)',
        paddingTop: '110px',
        paddingBottom: '80px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ maxWidth: '780px', margin: '0 auto', padding: '0 20px' }}>
        <button
          className="back-button"
          type="button"
          onClick={onBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '20px',
            background: 'none',
            border: 'none',
            color: '#331f0f',
            cursor: 'pointer',
            fontSize: '16px',
            padding: 0,
          }}
        >
          <ArrowLeft aria-hidden="true" size={18} />
          <span>Back to fixes</span>
        </button>

        <h1 style={{ fontSize: '34px', color: '#331f0f', margin: '0 0 8px', fontWeight: 500 }}>
          {isEditing ? 'Edit item' : 'Start an order'}
        </h1>

        <p style={{ color: '#634d3f', fontSize: '16px', margin: '0 0 28px' }}>
          Riverside alterations, flat pricing upfront, pickup & return included.
        </p>

        <form onSubmit={submit}>
          {/* Section 1: The Garment */}
          <section className="flow-card" style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
              <span style={badgeStyle}>1</span>
              <h2 style={{ margin: 0, fontSize: '22px', color: '#331f0f', fontWeight: 500 }}>The garment</h2>
            </div>

            <div style={{ marginBottom: '22px' }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                What type of clothing?
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '8px' }}>
                {CLOTHING_OPTIONS.map(item => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => setGarment(item)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '12px',
                      border: garment === item ? '2px solid #331f0f' : '1px solid rgba(186, 154, 136, 0.4)',
                      background: garment === item ? '#f5eae6' : '#fff',
                      color: '#331f0f',
                      fontWeight: garment === item ? 600 : 400,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{item}</span>
                    {garment === item && <Check size={16} />}
                  </button>
                ))}
              </div>
              {garment === 'Other' && (
                <input
                  style={{
                    width: '100%',
                    marginTop: '10px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(186, 154, 136, 0.4)',
                    boxSizing: 'border-box',
                  }}
                  placeholder="Specify clothing item (e.g. Romper, curtains)"
                  value={customGarment}
                  onChange={e => setCustomGarment(e.target.value)}
                  required
                />
              )}
            </div>

            <div style={{ marginBottom: '22px' }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                What type of material?
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '8px' }}>
                {MATERIAL_OPTIONS.map(mat => (
                  <button
                    type="button"
                    key={mat}
                    onClick={() => setMaterial(mat)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '12px',
                      border: material === mat ? '2px solid #331f0f' : '1px solid rgba(186, 154, 136, 0.4)',
                      background: material === mat ? '#f5eae6' : '#fff',
                      color: '#331f0f',
                      fontWeight: material === mat ? 600 : 400,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{mat}</span>
                    {material === mat && <Check size={16} />}
                  </button>
                ))}
              </div>
              {material === 'Other' && (
                <input
                  style={{
                    width: '100%',
                    marginTop: '10px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(186, 154, 136, 0.4)',
                    boxSizing: 'border-box',
                  }}
                  placeholder="Specify fabric (e.g. Silk, velvet)"
                  value={customMaterial}
                  onChange={e => setCustomMaterial(e.target.value)}
                  required
                />
              )}
            </div>
            <div style={{ marginBottom: '22px' }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                Garment color
              </label>
              <input
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  border: '1px solid rgba(186, 154, 136, 0.4)',
                  boxSizing: 'border-box',
                  background: '#fff',
                  color: '#331f0f',
                }}
                placeholder="e.g. Navy blue, Olive green, Black"
                value={color}
                onChange={e => setColor(e.target.value)}
                required 
                maxLength={50}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                Garment description
              </label>
              <input
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  border: '1px solid rgba(186, 154, 136, 0.4)',
                  boxSizing: 'border-box',
                  background: '#fff',
                  color: '#331f0f',
                }}
                placeholder="e.g. High-waisted work trousers with front pleats"
                value={description}
                onChange={e => setDescription(e.target.value)}
                required
                maxLength={200}
              />
            </div>


            {/* Garment Size */}
           <div style={{ marginTop: '22px' }}>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
              Garment size
            </label>

            {/* Size pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'Number'].map((s) => {
                const isSelected = selectedSize === s
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(s)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '10px',
                      border: isSelected ? '2px solid #331f0f' : '1px solid rgba(186, 154, 136, 0.4)',
                      backgroundColor: isSelected ? '#331f0f' : '#fff',
                      color: isSelected ? '#fff' : '#331f0f',
                      fontWeight: 600,
                      fontSize: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {s}
                  </button>
                )
              })}
            </div>
            <input
              required
              value={selectedSize === 'Number' ? numericSize : selectedSize}
              onChange={() => {}}
              style={{
                opacity: 0,
                width: '1px',
                height: '1px',
                position: 'absolute',
                border: 'none',
                padding: 0,
                margin: 0
              }}
            />

            {/* Numeric input box if "Number" is chosen */}
            {selectedSize === 'Number' && (
              <div style={{ marginTop: '10px' }}>
                <input
                  type="number"
                  placeholder="e.g. 4, 6, 30, 32"
                  value={numericSize}
                 
                  onChange={(e) => {
                      const val = e.target.value
                      // if input is empty or be 0-postive numbers
                      if (val === '' || Number(val) >= 0) {
                        setNumericSize(val)
                      }
                    }}
                    onKeyDown={(e) => {
                      // prevents negatives and empty 
                      if (e.key === '-' || e.key === 'e') {
                        e.preventDefault()
                      }
                    }}
                  required
                  style={{
                    width: '100%',
                    maxWidth: '260px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(186, 154, 136, 0.4)',
                    boxSizing: 'border-box',
                    background: '#fff',
                    color: '#331f0f',
                  }}
                />
              </div>
            )}
          </div>
          </section>

        
          {/* Section 2: Alteration Service */}
          <section className="flow-card" style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
              <span style={badgeStyle}>2</span>
              <h2 style={{ margin: 0, fontSize: '22px', color: '#331f0f', fontWeight: 500 }}>Alteration service</h2>
            </div>

            <div style={{ marginBottom: '22px' }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                Choose a service
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '10px' }}>
                {sampleServices.map(s => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => setService(s)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: service?.id === s.id ? '2px solid #331f0f' : '1px solid rgba(186, 154, 136, 0.4)',
                      background: service?.id === s.id ? '#f5eae6' : '#fff',
                      color: '#331f0f',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <strong style={{ display: 'block', fontSize: '15px' }}>{s.name}</strong>
                      <small style={{ color: '#735d4f' }}>{s.price}</small>
                    </div>
                    {service?.id === s.id && <Check size={16} />}
                  </button>
                ))}
              </div>
              <input
                tabIndex={-1}
                value={service?.id ?? ''}
                required
                onChange={() => {}}
                style={{
                  opacity: 0,
                  width: '1px',
                  height: '1px',
                  border: 'none',
                  position: 'absolute',
                  pointerEvents: 'none',
                }}
              />

            </div>

            {isStandardButtonService && (
              <div style={{ marginBottom: '22px' }}>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                  Number of buttons
                </label>
                <select
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(186, 154, 136, 0.4)',
                    background: '#fff',
                    color: '#331f0f',
                  }}
                  value={answers['Number of buttons to replace'] ?? '1 button'}
                  onChange={e => setAnswers({ ...answers, 'Number of buttons to replace': e.target.value })}
                >
                  <option value="1 button">1 button</option>
                  <option value="2 buttons">2 buttons</option>
                </select>
              </div>
            )}

            {service?.questions?.map(question => (
              <div key={`${service?.id}-${question}`} style={{ marginBottom: '22px' }}>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                  {question}
                </label>
                <textarea
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(186, 154, 136, 0.4)',
                    boxSizing: 'border-box',
                    background: '#fff',
                    color: '#331f0f',
                  }}
                  rows={2}
                  value={answers[question] ?? ''}
                  onChange={e => setAnswers({ ...answers, [question]: e.target.value })}
                  required
                  maxLength={500}
                />
              </div>
            ))}

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '8px', color: '#331f0f' }}>
                Specific alteration instructions
              </label>
              <textarea
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  border: '1px solid rgba(186, 154, 136, 0.4)',
                  boxSizing: 'border-box',
                  background: '#fff',
                  color: '#331f0f',
                }}
                rows={3}
                placeholder="e.g. Preserve original hem, take in 1 inch at waist"
                value={answers['Specific instructions'] ?? ''}
                onChange={e => setAnswers({ ...answers, 'Specific instructions': e.target.value })}
                maxLength={500}
              />
            </div>
          </section>

          {/* Section 3: Photos */}
          <section className="flow-card" style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
              <span style={badgeStyle}>3</span>
              <h2 style={{ margin: 0, fontSize: '22px', color: '#331f0f', fontWeight: 500 }}>Garment photos</h2>
            </div>
            <p style={{ color: '#735d4f', fontSize: '14px', margin: '0 0 20px' }}>
              Upload clear front, back, and close-up photos of the garment. JPG, PNG, or WebP up to 8 MB each; photos are compressed on your device before they are saved.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
              <PhotoUpload
                label="Front of garment"
                description="Show the full front."
                photo={photos.front}
                onPhotoChange={front => setPhotos(curr => ({ ...curr, front }))}
                required
              />
              <PhotoUpload
                label="Back of garment"
                description="Show the full back."
                photo={photos.back}
                onPhotoChange={back => setPhotos(curr => ({ ...curr, back }))}
                required
              />

              <PhotoUpload
                label="Close-up of spot"
                description="Close-up of the area to hem, repair, or alter."
                photo={photos.detail}
                onPhotoChange={detail => setPhotos(curr => ({ ...curr, detail }))}
                required
              />
            </div>
          </section>

          {/* Submit Action */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 0 40px' }}>
            <button
              className="button button-primary"
              type="submit"
              style={{
                padding: '16px 36px',
                fontSize: '17px',
                borderRadius: '999px',
                cursor: 'pointer',
              }}
            >
              {isEditing ? `Update item — ${service?.price ?? '$0'}` : `Add to cart — ${service?.price ?? '$0'}`}

            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
