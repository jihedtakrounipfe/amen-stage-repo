"use client"

import { useState } from "react"
import Image from "next/image"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Play, FileText, Download, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface VehicleMediaProps {
  images: string[]
  videos: string[]
  inspectionReport: string | null
}

export function VehicleMedia({ images, videos, inspectionReport }: VehicleMediaProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null)

  if (images.length === 0 && videos.length === 0 && !inspectionReport) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Images Gallery */}
      {images.length > 0 && (
        <div>
          <h4 className="mb-4 text-lg font-semibold">Photos du véhicule</h4>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {images.map((imageUrl, index) => (
              <div
                key={index}
                className="group relative aspect-square cursor-pointer overflow-hidden rounded-lg border bg-gray-100 transition-transform hover:scale-105"
                onClick={() => setSelectedImage(imageUrl)}
              >
                <Image
                  src={imageUrl}
                  alt={`Photo du véhicule ${index + 1}`}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                />
                <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Videos */}
      {videos.length > 0 && (
        <div>
          <h4 className="mb-4 text-lg font-semibold">Vidéos</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {videos.map((videoUrl, index) => (
              <Card
                key={index}
                className="group cursor-pointer transition-shadow hover:shadow-lg"
                onClick={() => setSelectedVideo(videoUrl)}
              >
                <CardContent className="relative aspect-video p-0">
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                    <Play className="h-16 w-16 text-white opacity-80" />
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="text-sm font-medium text-white">
                      Vidéo {index + 1}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Inspection Report */}
      {inspectionReport && (
        <div>
          <h4 className="mb-4 text-lg font-semibold">Rapport d&apos;inspection</h4>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-amen-primary" />
                <div>
                  <p className="font-medium">Rapport d&apos;inspection</p>
                  <p className="text-sm text-gray-500">
                    Document PDF disponible au téléchargement
                  </p>
                </div>
              </div>
              <a href={inspectionReport} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger
                </Button>
              </a>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Image Modal */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Photo du véhicule</DialogTitle>
          </DialogHeader>
          {selectedImage && (
            <div className="relative aspect-video w-full">
              <Image
                src={selectedImage}
                alt="Photo du véhicule"
                fill
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Video Modal */}
      <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Vidéo du véhicule</DialogTitle>
          </DialogHeader>
          {selectedVideo && (
            <div className="relative aspect-video w-full">
              <video
                src={selectedVideo}
                controls
                className="h-full w-full rounded-lg"
              >
                Votre navigateur ne supporte pas la lecture de vidéos.
              </video>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
